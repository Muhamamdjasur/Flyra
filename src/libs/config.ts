import mongoose from "mongoose";

export const AUTH_TIMER = 24;
export const MORGAN_FORMAT = `:method :url :response-time [:status] \n`;

/** All flight times are entered and searched in this time zone (Korea) **/
export const TIME_OFFSET = "+09:00";
export const TIME_ZONE = "Asia/Seoul";

export const SERVICE_FEE = 5;
export const FREE_FEE_AMOUNT = 100;
export const MAX_TICKETS = 9;

/** BOOKING RULES **/
export const PAYMENT_MINUTES = 30; // an unpaid booking is cancelled after this time
export const ADULT_AGE = 18; // each flight needs one adult passenger
export const PASSPORT_EXTRA_MONTHS = 6; // international flights: passport valid 6 months after the flight

/** REFUND RULES (a paid booking is cancelled) **/
export const FULL_REFUND_HOURS = 24; // more than 24 hours before departure: all ticket money back
export const LATE_REFUND_RATE = 0.5; // less than 24 hours: half of the ticket money back

export const shapeIntoMongooseObjectId = (target: any) => {
    return typeof target === 'string' ? new mongoose.Types.ObjectId(target) : target;
};
