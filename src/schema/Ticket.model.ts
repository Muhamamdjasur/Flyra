import mongoose, { Schema } from "mongoose";
import { PassengerGender } from "../libs/enums/passenger.enum";

/** one person on the flight, written like in the passport **/
const passengerSchema = new Schema(
    {
        firstName: { type: String, required: true },
        lastName: { type: String, required: true },
        gender: { type: String, enum: PassengerGender, required: true },
        birthDate: { type: String, required: true }, // YYYY-MM-DD
        nationality: { type: String, required: true },
        passportNumber: { type: String, required: true },
        passportExpiry: { type: String, required: true }, // YYYY-MM-DD
        ticketNumber: { type: String }, // given after the payment
    },
    { _id: false }
);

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

        passengers: {
            type: [passengerSchema],
            default: [],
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

ticketSchema.index({ flightId: 1, "passengers.passportNumber": 1 });

export default mongoose.model("Ticket", ticketSchema);
