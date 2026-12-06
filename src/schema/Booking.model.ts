import mongoose, { Schema } from "mongoose";
import { BookingStatus } from "../libs/enums/booking.enum";
import { PaymentMethod } from "../libs/enums/payment.enum";

const bookingSchema = new Schema(
    {
        bookingCode: {
            type: String, // PNR, for example FLY7K2
            index: { unique: true, sparse: true },
        },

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

        contactEmail: {
            type: String,
        },

        contactPhone: {
            type: String,
        },

        paymentDeadline: {
            type: Date, // unpaid booking is cancelled after this time
        },

        paymentMethod: {
            type: String,
            enum: PaymentMethod,
        },

        paidAt: {
            type: Date,
        },

        refundAmount: {
            type: Number, // money back after a cancel
        },

        cancelledAt: {
            type: Date,
        },

        memberId: {
            type: Schema.Types.ObjectId,
            required: true,
            ref: "Member",
        },
    },
    { timestamps: true }
);

bookingSchema.index({ bookingStatus: 1, paymentDeadline: 1 });

export default mongoose.model("Booking", bookingSchema);
