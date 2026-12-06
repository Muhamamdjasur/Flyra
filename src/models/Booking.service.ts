import { Types } from "mongoose";
import { Member } from "../libs/types/member";
import {
    Booking,
    BookingInput,
    BookingInquiry,
    BookingUpdateInput,
    PaymentInput,
    TicketInput,
} from "../libs/types/booking";
import { PaymentMethod } from "../libs/enums/payment.enum";
import { Passenger } from "../libs/types/passenger";
import {
    FREE_FEE_AMOUNT,
    FULL_REFUND_HOURS,
    LATE_REFUND_RATE,
    MAX_TICKETS,
    PAYMENT_MINUTES,
    SERVICE_FEE,
    shapeIntoMongooseObjectId,
} from "../libs/config";
import BookingModel from "../schema/Booking.model";
import TicketModel from "../schema/Ticket.model";
import FlightModel from "../schema/Flight.model";
import Errors, { HttpCode, Message } from "../libs/Errors";
import MemberService from "./Member.service";
import { BookingStatus } from "../libs/enums/booking.enum";
import { FlightCollection, FlightStatus } from "../libs/enums/flight.enum";
import { T } from "../libs/types/common";
import { checkContact, checkPassengers } from "../libs/utils/passenger";

interface Seat {
    flightId: Types.ObjectId;
    itemQuantity: number;
    itemPrice: number;
    passengers: Passenger[];
}

/** which status can be changed to which (PAUSE -> PROCESS only by payBooking) **/
const NEXT_STATUS: Record<BookingStatus, BookingStatus[]> = {
    [BookingStatus.PAUSE]: [BookingStatus.DELETE],
    [BookingStatus.PROCESS]: [BookingStatus.FINISH, BookingStatus.DELETE],
    [BookingStatus.FINISH]: [],
    [BookingStatus.DELETE]: [],
};

const ACTIVE = [BookingStatus.PAUSE, BookingStatus.PROCESS];

/** PNR like FLY7K2: no 0/O and 1/I, they look the same **/
const CODE_LETTERS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const makeBookingCode = () =>
    "FL" + Array.from({ length: 4 }, () => CODE_LETTERS[Math.floor(Math.random() * CODE_LETTERS.length)]).join("");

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

    /** SPA */

    public async createBooking(member: Member, input: BookingInput): Promise<Booking> {
        const contact = checkContact(input?.contactEmail, input?.contactPhone);
        const items = this.shapeTickets(input?.items);

        // 1. passengers are checked before any seat is taken
        const checked: TicketInput[] = [];
        for (const item of items) checked.push(await this.checkItem(item));

        const reserved: Seat[] = [];
        try {
            // 2. take the seats one by one
            for (const item of checked) reserved.push(await this.reserveSeats(item));

            // 3. count the money with prices from the database
            const amount = reserved.reduce(
                (sum: number, seat: Seat) => sum + seat.itemPrice * seat.itemQuantity,
                0
            );
            const fee = amount < FREE_FEE_AMOUNT ? SERVICE_FEE : 0;

            // 4. save booking and tickets
            const newBooking = await this.createWithCode({
                bookingTotal: amount + fee,
                bookingFee: fee,
                ...contact,
                paymentDeadline: new Date(Date.now() + PAYMENT_MINUTES * 60 * 1000),
                memberId: shapeIntoMongooseObjectId(member._id),
            });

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
        await this.cancelExpiredBookings();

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
                ...this.joinTicketsAndFlights(),
            ])
            .exec()) as unknown as Booking[];
    }

    public async getBooking(member: Member, id: string): Promise<Booking> {
        if (!Types.ObjectId.isValid(id)) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        await this.cancelExpiredBookings();

        const result = (await this.bookingModel
            .aggregate([
                {
                    $match: {
                        _id: shapeIntoMongooseObjectId(id),
                        memberId: shapeIntoMongooseObjectId(member._id),
                    },
                },
                ...this.joinTicketsAndFlights(),
            ])
            .exec()) as unknown as Booking[];
        if (!result.length) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result[0];
    }

    /**
     * demo payment: the card is checked on the client and never sent here,
     * only the payment method is saved
     */
    public async payBooking(member: Member, input: PaymentInput): Promise<Booking> {
        if (!Types.ObjectId.isValid(input?.bookingId))
            throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        if (!Object.values(PaymentMethod).includes(input.paymentMethod))
            throw new Errors(HttpCode.BAD_REQUEST, Message.PAYMENT_METHOD);

        await this.cancelExpiredBookings();
        const memberId = shapeIntoMongooseObjectId(member._id),
            bookingId = shapeIntoMongooseObjectId(input.bookingId);

        const booking = (await this.bookingModel
            .findOne({ _id: bookingId, memberId: memberId })
            .lean()
            .exec()) as unknown as Booking | null;
        if (!booking) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        // cancelled by the payment deadline
        const timeOver = booking.paymentDeadline && booking.paymentDeadline <= new Date();
        if (booking.bookingStatus === BookingStatus.DELETE && timeOver)
            throw new Errors(HttpCode.BAD_REQUEST, Message.PAYMENT_TIME_OVER);
        if (booking.bookingStatus !== BookingStatus.PAUSE)
            throw new Errors(HttpCode.BAD_REQUEST, Message.ALREADY_PAID);

        const tickets = (await this.ticketModel
            .find({ bookingId: bookingId })
            .lean()
            .exec()) as unknown as Seat[];
        await this.checkFlightTime(tickets, BookingStatus.PAUSE, BookingStatus.PROCESS);

        // the status is in the filter: one booking is paid only once
        const result = (await this.bookingModel
            .findOneAndUpdate(
                { _id: bookingId, memberId: memberId, bookingStatus: BookingStatus.PAUSE },
                {
                    bookingStatus: BookingStatus.PROCESS,
                    paymentMethod: input.paymentMethod,
                    paidAt: new Date(),
                },
                { new: true }
            )
            .exec()) as unknown as Booking | null;
        if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.ALREADY_PAID);

        await this.issueTicketNumbers(booking);
        await this.memberService.addUserPoint(member, 1);

        return this.getBooking(member, input.bookingId);
    }

    /** cancel (PAUSE or PROCESS -> DELETE) and finish (PROCESS -> FINISH) **/
    public async updateBooking(member: Member, input: BookingUpdateInput): Promise<Booking> {
        if (!Types.ObjectId.isValid(input?.bookingId))
            throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        const memberId = shapeIntoMongooseObjectId(member._id),
            bookingId = shapeIntoMongooseObjectId(input.bookingId),
            nextStatus = input.bookingStatus;

        await this.cancelExpiredBookings();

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

        const update: T = { bookingStatus: nextStatus };
        if (nextStatus === BookingStatus.DELETE) {
            update.cancelledAt = new Date();
            update.refundAmount =
                oldStatus === BookingStatus.PROCESS ? await this.countRefund(oldBooking, tickets) : 0;
        }

        // the old status is in the filter, so two clicks can not change it twice
        const result = (await this.bookingModel
            .findOneAndUpdate(
                { _id: bookingId, memberId: memberId, bookingStatus: oldStatus },
                update,
                { new: true }
            )
            .exec()) as unknown as Booking | null;
        if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

        if (nextStatus === BookingStatus.DELETE) {
            await this.releaseSeats(tickets);
            if (oldStatus === BookingStatus.PROCESS)
                await this.memberService.addUserPoint(member, -1);
        }

        return result;
    }

    /**
     * unpaid bookings after the payment deadline => cancelled, seats come back
     * runs every minute (server.ts) and before the booking requests
     */
    public async cancelExpiredBookings(): Promise<number> {
        const expired = await this.bookingModel
            .find(
                { bookingStatus: BookingStatus.PAUSE, paymentDeadline: { $lte: new Date() } },
                { _id: 1 }
            )
            .lean()
            .exec();

        let cancelled = 0;
        for (const booking of expired) {
            // the status is in the filter: one booking is cancelled only once
            const result = await this.bookingModel
                .findOneAndUpdate(
                    { _id: booking._id, bookingStatus: BookingStatus.PAUSE },
                    { bookingStatus: BookingStatus.DELETE, cancelledAt: new Date(), refundAmount: 0 }
                )
                .exec();
            if (!result) continue;

            const tickets = (await this.ticketModel
                .find({ bookingId: booking._id })
                .lean()
                .exec()) as unknown as Seat[];
            await this.releaseSeats(tickets);
            cancelled++;
        }
        if (cancelled) console.log(`${cancelled} unpaid bookings were cancelled`);
        return cancelled;
    }

    /** SSR */

    public async getAllBookings(): Promise<Booking[]> {
        await this.cancelExpiredBookings();

        return (await this.bookingModel
            .aggregate([
                { $sort: { createdAt: -1 } },
                { $limit: 100 },
                ...this.joinTicketsAndFlights(),
                {
                    $lookup: {
                        from: "members",
                        localField: "memberId",
                        foreignField: "_id",
                        as: "memberData",
                        pipeline: [{ $project: { memberNick: 1, memberPhone: 1 } }],
                    },
                },
                { $unwind: { path: "$memberData", preserveNullAndEmptyArrays: true } },
            ])
            .exec()) as unknown as Booking[];
    }

    /** helpers */

    private joinTicketsAndFlights() {
        return [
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
        ];
    }

    /** a random PNR can repeat: try again with a new one **/
    private async createWithCode(data: T): Promise<Booking> {
        for (let attempt = 0; attempt < 5; attempt++) {
            try {
                return (await this.bookingModel.create({
                    ...data,
                    bookingCode: makeBookingCode(),
                })) as unknown as Booking;
            } catch (err: any) {
                if (err?.code !== 11000) throw err; // 11000 = duplicate key
            }
        }
        throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
    }

    /** checks the client input and joins the same flights **/
    private shapeTickets(input: TicketInput[]): TicketInput[] {
        const wrong = new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        if (!Array.isArray(input) || !input.length) throw wrong;

        const total = new Map<string, TicketInput>();
        input.forEach((item) => {
            const quantity = Number(item?.itemQuantity),
                flightId = String(item?.flightId);
            if (!Number.isInteger(quantity) || quantity < 1 || !Types.ObjectId.isValid(flightId))
                throw wrong;
            if (!Array.isArray(item.passengers) || item.passengers.length !== quantity)
                throw new Errors(HttpCode.BAD_REQUEST, Message.PASSENGER_COUNT);

            const old = total.get(flightId);
            total.set(flightId, {
                flightId,
                itemQuantity: (old?.itemQuantity ?? 0) + quantity,
                passengers: [...(old?.passengers ?? []), ...item.passengers],
            });
        });

        return Array.from(total.values()).map((item) => {
            if (item.itemQuantity > MAX_TICKETS) throw wrong;
            return item;
        });
    }

    /** passenger rules need the flight date and type **/
    private async checkItem(item: TicketInput): Promise<TicketInput> {
        const flight = await this.flightModel
            .findOne({
                _id: shapeIntoMongooseObjectId(item.flightId),
                flightStatus: FlightStatus.PROCESS,
                departureAt: { $gt: new Date() },
            })
            .lean()
            .exec();
        if (!flight) throw new Errors(HttpCode.BAD_REQUEST, Message.NO_SEATS);

        const passengers = checkPassengers(
            item.passengers,
            item.itemQuantity,
            flight.departureAt as Date,
            flight.flightCollection === FlightCollection.INTERNATIONAL
        );
        await this.checkBookedPassports(item.flightId, passengers);

        return { ...item, passengers };
    }

    /** one person can not have two active bookings on the same flight **/
    private async checkBookedPassports(flightId: string, passengers: Passenger[]): Promise<void> {
        const tickets = await this.ticketModel
            .find(
                {
                    flightId: shapeIntoMongooseObjectId(flightId),
                    "passengers.passportNumber": { $in: passengers.map((ele) => ele.passportNumber) },
                },
                { bookingId: 1 }
            )
            .lean()
            .exec();
        if (!tickets.length) return;

        const active = await this.bookingModel
            .countDocuments({
                _id: { $in: tickets.map((ticket) => ticket.bookingId) },
                bookingStatus: { $in: ACTIVE },
            })
            .exec();
        if (active) throw new Errors(HttpCode.BAD_REQUEST, Message.PASSPORT_BOOKED);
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
            passengers: item.passengers as Passenger[],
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
     * refund of a paid booking: the service fee is not returned
     * more than 24 hours before the first flight => all ticket money, else half
     */
    private async countRefund(booking: Booking, tickets: Seat[]): Promise<number> {
        const first = await this.flightModel
            .findOne({ _id: { $in: tickets.map((ticket) => ticket.flightId) } })
            .sort({ departureAt: 1 })
            .lean()
            .exec();
        const ticketMoney = booking.bookingTotal - booking.bookingFee;
        if (!first) return ticketMoney;

        const hoursLeft = ((first.departureAt as Date).getTime() - Date.now()) / (60 * 60 * 1000);
        return hoursLeft > FULL_REFUND_HOURS
            ? ticketMoney
            : Math.round(ticketMoney * LATE_REFUND_RATE * 100) / 100;
    }

    /** e-ticket for every passenger after the payment: FL7K2Q-01, FL7K2Q-02 ... **/
    private async issueTicketNumbers(booking: Booking): Promise<void> {
        const code = booking.bookingCode ?? String(booking._id).slice(-6).toUpperCase();
        const tickets = await this.ticketModel.find({ bookingId: booking._id }).exec();

        let number = 0;
        for (const ticket of tickets) {
            (ticket.passengers as unknown as Passenger[]).forEach((passenger) => {
                number++;
                passenger.ticketNumber = `${code}-${String(number).padStart(2, "0")}`;
            });
            await ticket.save();
        }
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
