import Errors, { HttpCode, Message } from "../libs/Errors";
import { shapeIntoMongooseObjectId, TIME_OFFSET } from "../libs/config";
import { FlightStatus } from "../libs/enums/flight.enum";
import { T } from "../libs/types/common";
import { Flight, FlightCities, FlightInput, FlightInquiry, FlightUpdateInput } from "../libs/types/flight";
import FlightModel from "../schema/Flight.model";
import { Types } from "mongoose";
import ViewService from "./View.service";
import { ViewInput } from "../libs/types/view";
import { ViewGroup } from "../libs/enums/view.enum";
import LikeService from "./Like.service";
import { LikeGroup } from "../libs/enums/like.enum";
import TicketModel from "../schema/Ticket.model";
import BookingModel from "../schema/Booking.model";
import LikeModel from "../schema/Like.model";
import ViewModel from "../schema/View.model";
import { BookingStatus } from "../libs/enums/booking.enum";

const escapeRegex = (value: string) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

class FlightService {
    private readonly flightModel;
    public viewService;
    public likeService;

    constructor() {
        this.flightModel = FlightModel;
        this.viewService = new ViewService();
        this.likeService = new LikeService();
    }

    /** SPA */

    public async getFlights(inquiry: FlightInquiry): Promise<Flight[]> {
        // only active flights that have not departed yet
        const match: T = {
            flightStatus: FlightStatus.PROCESS,
            departureAt: { $gt: new Date() },
        };

        if (inquiry.flightCollection) match.flightCollection = inquiry.flightCollection;
        if (inquiry.flightClass) match.flightClass = inquiry.flightClass;
        if (inquiry.flightFrom)
            match.flightFrom = new RegExp(`^${escapeRegex(inquiry.flightFrom.trim())}$`, "i");
        if (inquiry.flightTo)
            match.flightTo = new RegExp(`^${escapeRegex(inquiry.flightTo.trim())}$`, "i");
        if (inquiry.date) {
            const start = new Date(`${inquiry.date}T00:00:00${TIME_OFFSET}`);
            if (isNaN(start.getTime()))
                throw new Errors(HttpCode.BAD_REQUEST, Message.FULFILL_INPUTS);
            const end = new Date(start.getTime() + 24 * 60 * 60 * 1000);
            match.departureAt = { $gt: new Date(), $gte: start, $lt: end };
        }
        if (inquiry.search) {
            const regex = new RegExp(escapeRegex(inquiry.search), "i");
            match.$or = [
                { flightTo: regex },
                { flightFrom: regex },
                { flightAirline: regex },
                { flightNumber: regex },
            ];
        }

        // cheapest and soonest go up, newest and most viewed too
        const sorts: Record<string, 1 | -1> = {
            createdAt: -1,
            flightViews: -1,
            flightLikes: -1,
            flightPrice: 1,
            departureAt: 1,
        };
        const order = Object.keys(sorts).includes(inquiry.order) ? inquiry.order : "createdAt";
        const page = inquiry.page > 0 ? Math.floor(inquiry.page) : 1;
        const limit = inquiry.limit > 0 ? Math.min(Math.floor(inquiry.limit), 100) : 10;

        return (await this.flightModel
            .aggregate([
                { $match: match },
                { $sort: { [order]: sorts[order], _id: 1 } },
                { $skip: (page - 1) * limit },
                { $limit: limit },
            ])
            .exec()) as unknown as Flight[];
    }

    public async getCities(): Promise<FlightCities> {
        const match = { flightStatus: FlightStatus.PROCESS, departureAt: { $gt: new Date() } };
        const from = (await this.flightModel.distinct("flightFrom", match).exec()) as unknown as string[];
        const to = (await this.flightModel.distinct("flightTo", match).exec()) as unknown as string[];
        return { from: from.sort(), to: to.sort() };
    }

    public async getFlight(
        memberId: Types.ObjectId | null,
        id: string
    ): Promise<Flight> {
        const flightId = this.shapeId(id);

        let result = (await this.flightModel
            .findOne({ _id: flightId, flightStatus: FlightStatus.PROCESS })
            .lean()
            .exec()) as unknown as Flight | null;
        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        if (memberId) {
            // 1. Check view log existence
            const input: ViewInput = {
                memberId: shapeIntoMongooseObjectId(memberId),
                viewRefId: flightId,
                viewGroup: ViewGroup.FLIGHT,
            };
            const existView = await this.viewService.checkViewExistence(input);

            if (!existView) {
                try {
                    // 2. Insert new view log
                    await this.viewService.insertMemberView(input);

                    // 3. Increase view count (only for a first-time view)
                    const updated = (await this.flightModel
                        .findByIdAndUpdate(flightId, { $inc: { flightViews: 1 } }, { new: true })
                        .lean()
                        .exec()) as unknown as Flight | null;
                    if (updated) result = updated;
                } catch (err) {
                    // two requests at the same time: the view is already counted
                    console.log("Error, model:getFlight view", err);
                }
            }
        }

        return result;
    }

    /** like <=> unlike a flight, the like counter changes too **/
    public async likeFlight(memberId: Types.ObjectId, id: string): Promise<Flight> {
        const flightId = this.shapeId(id);
        const exist = await this.flightModel
            .exists({ _id: flightId, flightStatus: { $ne: FlightStatus.DELETE } })
            .exec();
        if (!exist) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        const modifier = await this.likeService.toggleLike({
            memberId: shapeIntoMongooseObjectId(memberId),
            likeRefId: flightId,
            likeGroup: LikeGroup.FLIGHT,
        });

        const result = (await this.flightModel
            .findByIdAndUpdate(flightId, { $inc: { flightLikes: modifier } }, { new: true })
            .lean()
            .exec()) as unknown as Flight;
        return result;
    }

    /** saved flights of a member, the last liked first **/
    public async getLikedFlights(memberId: Types.ObjectId): Promise<Flight[]> {
        const ids = await this.likeService.getLikedRefIds({
            memberId: shapeIntoMongooseObjectId(memberId),
            likeGroup: LikeGroup.FLIGHT,
        });

        const flights = (await this.flightModel
            .find({ _id: { $in: ids }, flightStatus: { $ne: FlightStatus.DELETE } })
            .lean()
            .exec()) as unknown as Flight[];

        const order = ids.map((id) => String(id));
        return flights.sort((a, b) => order.indexOf(String(a._id)) - order.indexOf(String(b._id)));
    }

    /** SSR */

    public async getAllFlights(): Promise<Flight[]> {
        return (await this.flightModel
            .find()
            .sort({ departureAt: 1 })
            .lean()
            .exec()) as unknown as Flight[];
    }

    public async createNewFlight(input: FlightInput): Promise<Flight> {
        const times = this.checkFlightInput(input);

        try {
            return (await this.flightModel.create({
                ...this.pickFlightFields(input),
                ...times,
                flightImages: input.flightImages,
                flightStatus: FlightStatus.PAUSE,
                flightViews: 0,
            })) as unknown as Flight;
        } catch (err) {
            console.log("Error, model:createNewFlight", err);
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    /** full edit from the admin form, new images are optional **/
    public async editFlight(id: string, input: FlightInput): Promise<Flight> {
        const flightId = this.shapeId(id);
        const old = (await this.flightModel.findById(flightId).lean().exec()) as unknown as Flight | null;
        if (!old) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        const times = this.checkFlightInput(input, old);
        const data: T = { ...this.pickFlightFields(input), ...times };
        if (input.flightImages?.length) data.flightImages = input.flightImages;

        // people paid for this route and time: they can not be changed under them
        const changed =
            String(old.flightFrom) !== String(data.flightFrom) ||
            String(old.flightTo) !== String(data.flightTo) ||
            old.departureAt.getTime() !== times.departureAt.getTime() ||
            old.arrivalAt.getTime() !== times.arrivalAt.getTime();
        if (changed && (await this.countActiveBookings(flightId)))
            throw new Errors(HttpCode.BAD_REQUEST, Message.FLIGHT_LOCKED);

        try {
            const result = (await this.flightModel
                .findByIdAndUpdate(flightId, data, { new: true, runValidators: true })
                .exec()) as unknown as Flight | null;
            if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
            return result;
        } catch (err) {
            console.log("Error, model:editFlight", err);
            if (err instanceof Errors) throw err;
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }
    }

    /**
     * active bookings => not allowed
     * old (cancelled, finished) bookings => soft delete, the history stays
     * no bookings => removed with its likes and views
     */
    public async deleteFlight(id: string): Promise<"deleted" | "hidden"> {
        const flightId = this.shapeId(id);
        const exist = await this.flightModel.exists({ _id: flightId }).exec();
        if (!exist) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        if (await this.countActiveBookings(flightId))
            throw new Errors(HttpCode.BAD_REQUEST, Message.FLIGHT_HAS_BOOKINGS);

        const hasHistory = await TicketModel.exists({ flightId: flightId }).exec();
        if (hasHistory) {
            await this.flightModel.findByIdAndUpdate(flightId, { flightStatus: FlightStatus.DELETE }).exec();
            return "hidden";
        }

        await this.flightModel.deleteOne({ _id: flightId }).exec();
        await LikeModel.deleteMany({ likeRefId: flightId }).exec();
        await ViewModel.deleteMany({ viewRefId: flightId }).exec();
        return "deleted";
    }

    public async updateChosenFlight(id: string, input: FlightUpdateInput): Promise<Flight> {
        const data: T = {};
        const allowed = ["flightStatus", "flightPrice", "flightLeftSeats", "flightDesc"] as const;
        allowed.forEach((key) => {
            if (input[key] !== undefined) data[key] = input[key];
        });

        const result = (await this.flightModel
            .findOneAndUpdate({ _id: this.shapeId(id) }, data, { new: true, runValidators: true })
            .exec()) as unknown as Flight | null;
        if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

        return result;
    }

    /** unpaid and paid bookings that use this flight **/
    private async countActiveBookings(flightId: Types.ObjectId): Promise<number> {
        const bookingIds = await TicketModel.distinct("bookingId", { flightId: flightId }).exec();
        if (!bookingIds.length) return 0;
        return BookingModel.countDocuments({
            _id: { $in: bookingIds },
            bookingStatus: { $in: [BookingStatus.PAUSE, BookingStatus.PROCESS] },
        }).exec();
    }

    /** only the form fields, nothing else from the request **/
    private pickFlightFields(input: FlightInput): T {
        return {
            flightCollection: input.flightCollection,
            flightNumber: String(input.flightNumber ?? "").trim(),
            flightAirline: String(input.flightAirline ?? "").trim(),
            flightFrom: String(input.flightFrom ?? "").trim(),
            flightTo: String(input.flightTo ?? "").trim(),
            flightClass: input.flightClass,
            flightBaggage: Number(input.flightBaggage),
            flightPrice: Number(input.flightPrice),
            flightLeftSeats: Number(input.flightLeftSeats),
            flightDesc: input.flightDesc ?? "",
        };
    }

    /** times and cities; an old past time may stay when it is not changed **/
    private checkFlightInput(input: FlightInput, old?: Flight) {
        const departureAt = this.shapeTime(input.departureAt),
            arrivalAt = this.shapeTime(input.arrivalAt);
        const sameDeparture = old && old.departureAt.getTime() === departureAt.getTime();

        if ((!sameDeparture && departureAt <= new Date()) || arrivalAt <= departureAt)
            throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_FLIGHT_TIME);
        if (String(input.flightFrom).trim().toLowerCase() === String(input.flightTo).trim().toLowerCase())
            throw new Errors(HttpCode.BAD_REQUEST, Message.SAME_CITY);
        return { departureAt, arrivalAt };
    }

    private shapeId(id: string): Types.ObjectId {
        if (!Types.ObjectId.isValid(id))
            throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);
        return shapeIntoMongooseObjectId(id);
    }

    /** "2026-12-20T09:30" from the admin form => Date */
    private shapeTime(value: Date | string): Date {
        const text = String(value);
        const result = new Date(text.length === 16 ? `${text}:00${TIME_OFFSET}` : text);
        if (isNaN(result.getTime()))
            throw new Errors(HttpCode.BAD_REQUEST, Message.WRONG_FLIGHT_TIME);
        return result;
    }
}

export default FlightService;
