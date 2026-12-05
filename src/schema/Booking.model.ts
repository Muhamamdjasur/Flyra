import mongoose, { Schema } from "mongoose";
import { BookingStatus } from "../libs/enums/booking.enum";

const bookingSchema = new Schema(
    {
        bookingTotal: {
            type: Number,
            required: true,
        },

        bookingFee: {
            type: Number,
            required: true,
        },

        bookingStatus: {
            type: String,
            enum: BookingStatus,
            default: BookingStatus.PAUSE,
        },

        memberId: {
            type: Schema.Types.ObjectId,
            required: true,
            ref: "Member",
        },
    },
    { timestamps: true }
);

export default mongoose.model("Booking", bookingSchema);
