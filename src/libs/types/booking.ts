import { Types } from "mongoose";
import { BookingStatus } from "../enums/booking.enum";
import { Flight } from "./flight";

export interface Ticket {
    _id: Types.ObjectId;
    itemQuantity: number;
    itemPrice: number;
    bookingId: Types.ObjectId;
    flightId: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export interface Booking {
    _id: Types.ObjectId;
    bookingTotal: number;
    bookingFee: number;
    bookingStatus: BookingStatus;
    memberId: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    /** FROM AGGREGATIONS **/
    tickets?: Ticket[];
    flightData?: Flight[];
}

/** price is not accepted from the client, it is read from the database **/
export interface TicketInput {
    itemQuantity: number;
    flightId: string;
}

export interface BookingInquiry {
    page: number;
    limit: number;
    bookingStatus?: BookingStatus;
}

export interface BookingUpdateInput {
    bookingId: string;
    bookingStatus: BookingStatus;
}
