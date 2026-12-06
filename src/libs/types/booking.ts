import { Types } from "mongoose";
import { BookingStatus } from "../enums/booking.enum";
import { Flight } from "./flight";
import { Passenger, PassengerInput } from "./passenger";
import { Member } from "./member";
import { PaymentMethod } from "../enums/payment.enum";

export interface Ticket {
    _id: Types.ObjectId;
    itemQuantity: number;
    itemPrice: number;
    passengers: Passenger[];
    bookingId: Types.ObjectId;
    flightId: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
}

export interface Booking {
    _id: Types.ObjectId;
    bookingCode: string;
    bookingTotal: number;
    bookingFee: number;
    bookingStatus: BookingStatus;
    contactEmail: string;
    contactPhone: string;
    paymentDeadline: Date;
    paymentMethod?: PaymentMethod;
    paidAt?: Date;
    refundAmount?: number;
    cancelledAt?: Date;
    memberId: Types.ObjectId;
    createdAt: Date;
    updatedAt: Date;
    /** FROM AGGREGATIONS **/
    tickets?: Ticket[];
    flightData?: Flight[];
    memberData?: Member;
}

/** price is not accepted from the client, it is read from the database **/
export interface TicketInput {
    itemQuantity: number;
    flightId: string;
    passengers: PassengerInput[];
}

export interface BookingInput {
    contactEmail: string;
    contactPhone: string;
    items: TicketInput[];
}

export interface BookingInquiry {
    page: number;
    limit: number;
    bookingStatus?: BookingStatus;
}

export interface PaymentInput {
    bookingId: string;
    paymentMethod: PaymentMethod;
    // card numbers are never sent to the backend (demo payment)
}

export interface BookingUpdateInput {
    bookingId: string;
    bookingStatus: BookingStatus;
}
