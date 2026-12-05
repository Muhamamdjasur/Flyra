import mongoose from "mongoose";

export const AUTH_TIMER = 24;
export const MORGAN_FORMAT = `:method :url :response-time [:status] \n`;

/** All flight times are entered and searched in this time zone (Korea) **/
export const TIME_OFFSET = "+09:00";
export const TIME_ZONE = "Asia/Seoul";

export const SERVICE_FEE = 5;
export const FREE_FEE_AMOUNT = 100;
export const MAX_TICKETS = 9;

export const shapeIntoMongooseObjectId = (target: any) => {
    return typeof target === 'string' ? new mongoose.Types.ObjectId(target) : target;
};
