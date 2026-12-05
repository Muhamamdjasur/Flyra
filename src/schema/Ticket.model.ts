import mongoose, { Schema } from "mongoose";

const ticketSchema = new Schema(
    {
        itemQuantity: {
            type: Number,
            required: true,
        },

        itemPrice: {
            type: Number,
            required: true,
        },

        bookingId: {
            type: Schema.Types.ObjectId,
            ref: "Booking",
        },

        flightId: {
            type: Schema.Types.ObjectId,
            ref: "Flight",
        },
    },
    { timestamps: true, collection: "tickets" }
);

export default mongoose.model("Ticket", ticketSchema);
