import mongoose, { Schema } from "mongoose";
import { FlightBaggage, FlightClass, FlightCollection, FlightStatus } from "../libs/enums/flight.enum";

const flightSchema = new Schema(
    {
        flightStatus: {
            type: String,
            enum: FlightStatus,
            default: FlightStatus.PAUSE,
        },

        flightCollection: {
            type: String,
            enum: FlightCollection,
            required: true,
        },

        flightNumber: {
            type: String,
            required: true,
            trim: true,
            uppercase: true,
        },

        flightAirline: {
            type: String,
            required: true,
            trim: true,
        },

        flightFrom: {
            type: String,
            required: true,
            trim: true,
        },

        flightTo: {
            type: String,
            required: true,
            trim: true,
        },

        departureAt: {
            type: Date,
            required: true,
        },

        arrivalAt: {
            type: Date,
            required: true,
        },

        flightClass: {
            type: String,
            enum: FlightClass,
            default: FlightClass.ECONOMY,
        },

        flightBaggage: {
            type: Number,
            enum: [0, 15, 23, 32],
            default: FlightBaggage.NORMAL,
        },

        flightPrice: {
            type: Number,
            required: true,
            min: 0,
        },

        flightLeftSeats: {
            type: Number,
            required: true,
            min: 0,
        },

        flightDesc: {
            type: String,
        },

        flightImages: {
            type: [String],
            default: [],
        },

        flightViews: {
            type: Number,
            default: 0,
        },

        flightLikes: {
            type: Number,
            default: 0,
        },
    },
    { timestamps: true }
);

flightSchema.index(
    { flightNumber: 1, departureAt: 1, flightClass: 1 },
    { unique: true }
);

export default mongoose.model("Flight", flightSchema);
