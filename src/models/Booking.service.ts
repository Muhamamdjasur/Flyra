import { Types } from "mongoose";
import { Member } from "../libs/types/member";
import { Booking, BookingInquiry, BookingUpdateInput, TicketInput } from "../libs/types/booking";
import { FREE_FEE_AMOUNT, MAX_TICKETS, SERVICE_FEE, shapeIntoMongooseObjectId } from "../libs/config";
import BookingModel from "../schema/Booking.model";
import TicketModel from "../schema/Ticket.model";
import FlightModel from "../schema/Flight.model";
import Errors, { HttpCode, Message } from "../libs/Errors";
import MemberService from "./Member.service";
import { BookingStatus } from "../libs/enums/booking.enum";
import { FlightStatus } from "../libs/enums/flight.enum";
import { T } from "../libs/types/common";

interface Seat {
    flightId: Types.ObjectId;
    itemQuantity: number;
    itemPrice: number;
}

/** which status can be changed to which **/
const NEXT_STATUS: Record<BookingStatus, BookingStatus[]> = {
    [BookingStatus.PAUSE]: [BookingStatus.PROCESS, BookingStatus.DELETE],
    [BookingStatus.PROCESS]: [BookingStatus.FINISH, BookingStatus.DELETE],
    [BookingStatus.FINISH]: [],
    [BookingStatus.DELETE]: [],
};

class BookingService {
    private readonly bookingModel;
    private readonly ticketModel;
    private readonly flightModel;
    private readonly memberService;

    constructor() {
        this.bookingModel = BookingModel;
        this.ticketModel = TicketModel;
        this.flightModel = FlightModel;
        this.memberService = new MemberService();
    }

    public async createBooking(member: Member, input: TicketInput[]): Promise<Booking> {
        const items = this.shapeTickets(input);
        const reserved: Seat[] = [];

        try {
            // 1. take the seats one by one
            for (const item of items) reserved.push(await this.reserveSeats(item));

            // 2. count the money with prices from the database
            const amount = reserved.reduce(
                (sum: number, seat: Seat) => sum + seat.itemPrice * seat.itemQuantity,
                0
            );
            const fee = amount < FREE_FEE_AMOUNT ? SERVICE_FEE : 0;

            // 3. save booking and tickets
            const newBooking = (await this.bookingModel.create({
                bookingTotal: amount + fee,
                bookingFee: fee,
                memberId: shapeIntoMongooseObjectId(member._id),
            })) as unknown as Booking;

            try {
                await this.ticketModel.insertMany(
                    reserved.map((seat) => ({ ...seat, bookingId: newBooking._id }))
                );
            } catch (err) {
                await this.bookingModel.deleteOne({ _id: newBooking._id }).exec();
                throw err;
            }

            return newBooking;
        } catch (err) {
            console.log("Error, model:createBooking:", err);
            await this.releaseSeats(reserved);
            if (err instanceof Errors) throw err;
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    public async getMyBookings(member: Member, inquiry: BookingInquiry): Promise<Booking[]> {
        const memberId = shapeIntoMongooseObjectId(member._id);
        const matches: T = { memberId: memberId };
        if (inquiry.bookingStatus) matches.bookingStatus = inquiry.bookingStatus;

        const page = inquiry.page > 0 ? Math.floor(inquiry.page) : 1;
        const limit = inquiry.limit > 0 ? Math.min(Math.floor(inquiry.limit), 100) : 10;

        return (await this.bookingModel
            .aggregate([
                { $match: matches },
                { $sort: { updatedAt: -1 } },
                { $skip: (page - 1) * limit },
                { $limit: limit },
                {
                    $lookup: {
                        from: "tickets",
                        localField: "_id",
                        foreignField: "bookingId",
                        as: "tickets",
                    },
                },
                {
                    $lookup: {
                        from: "flights",
                        localField: "tickets.flightId",
                        foreignField: "_id",
                        as: "flightData",
                    },
                },
            ])
            .exec()) as unknown as Booking[];
    }

    public async updateBooking(member: Member, input: BookingUpdateInput): Promise<Booking> {
        if (!Types.ObjectId.isValid(input.bookingId))
            throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        const memberId = shapeIntoMongooseObjectId(member._id),
            bookingId = shapeIntoMongooseObjectId(input.bookingId),
            nextStatus = input.bookingStatus;

        const oldBooking = (await this.bookingModel
            .findOne({ _id: bookingId, memberId: memberId })
            .lean()
            .exec()) as unknown as Booking | null;
        if (!oldBooking) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        const oldStatus = oldBooking.bookingStatus;
        if (!NEXT_STATUS[oldStatus].includes(nextStatus))
            throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_BOOKING_STATUS);

        const tickets = (await this.ticketModel
            .find({ bookingId: bookingId })
            .lean()
            .exec()) as unknown as Seat[];
        await this.checkFlightTime(tickets, oldStatus, nextStatus);

        // the old status is in the filter, so two clicks can not change it twice
        const result = (await this.bookingModel
            .findOneAndUpdate(
                { _id: bookingId, memberId: memberId, bookingStatus: oldStatus },
                { bookingStatus: nextStatus },
                { new: true }
            )
            .exec()) as unknown as Booking | null;
        if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

        if (nextStatus === BookingStatus.PROCESS)
            await this.memberService.addUserPoint(member, 1);

        if (nextStatus === BookingStatus.DELETE) {
            await this.releaseSeats(tickets);
            if (oldStatus === BookingStatus.PROCESS)
                await this.memberService.addUserPoint(member, -1);
        }

        return result;
    }

    /** checks the client input and joins the same flights **/
    private shapeTickets(input: TicketInput[]): TicketInput[] {
        const wrong = new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        if (!Array.isArray(input) || !input.length) throw wrong;

        const total = new Map<string, number>();
        input.forEach((item) => {
            const quantity = Number(item?.itemQuantity),
                flightId = String(item?.flightId);
            if (!Number.isInteger(quantity) || quantity < 1 || !Types.ObjectId.isValid(flightId))
                throw wrong;
            total.set(flightId, (total.get(flightId) ?? 0) + quantity);
        });

        return Array.from(total, ([flightId, itemQuantity]) => {
            if (itemQuantity > MAX_TICKETS) throw wrong;
            return { flightId, itemQuantity };
        });
    }

    /** one atomic query: seats are checked and decreased together **/
    private async reserveSeats(item: TicketInput): Promise<Seat> {
        const flight = await this.flightModel
            .findOneAndUpdate(
                {
                    _id: shapeIntoMongooseObjectId(item.flightId),
                    flightStatus: FlightStatus.PROCESS,
                    departureAt: { $gt: new Date() },
                    flightLeftSeats: { $gte: item.itemQuantity },
                },
                { $inc: { flightLeftSeats: -item.itemQuantity } },
                { new: true }
            )
            .exec();
        if (!flight) throw new Errors(HttpCode.BAD_REQUEST, Message.NO_SEATS);

        return {
            flightId: shapeIntoMongooseObjectId(item.flightId),
            itemQuantity: item.itemQuantity,
            itemPrice: flight.flightPrice as number,
        };
    }

    private async releaseSeats(seats: Seat[]): Promise<void> {
        await Promise.all(
            seats.map((seat) =>
                this.flightModel
                    .findByIdAndUpdate(seat.flightId, { $inc: { flightLeftSeats: seat.itemQuantity } })
                    .exec()
            )
        );
    }

    /**
     * pay and cancel-after-payment: only before departure
     * finish: only after departure
     * cancel an unpaid booking: any time
     */
    private async checkFlightTime(
        tickets: Seat[],
        oldStatus: BookingStatus,
        nextStatus: BookingStatus
    ): Promise<void> {
        if (oldStatus === BookingStatus.PAUSE && nextStatus === BookingStatus.DELETE) return;

        const departed = await this.flightModel
            .countDocuments({
                _id: { $in: tickets.map((ticket) => ticket.flightId) },
                departureAt: { $lte: new Date() },
            })
            .exec();

        const allowed =
            nextStatus === BookingStatus.FINISH ? departed === tickets.length : departed === 0;
        if (!allowed) throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_BOOKING_STATUS);
    }
}

export default BookingService;
