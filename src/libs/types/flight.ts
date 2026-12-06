import { Types } from "mongoose";
import { FlightBaggage, FlightClass, FlightCollection, FlightStatus } from "../enums/flight.enum";

export interface Flight {
    _id: Types.ObjectId;
    flightStatus: FlightStatus;
    flightCollection: FlightCollection;
    flightNumber: string;
    flightAirline: string;
    flightFrom: string;
    flightTo: string;
    departureAt: Date;
    arrivalAt: Date;
    flightClass: FlightClass;
    flightBaggage: FlightBaggage;
    flightPrice: number;
    flightLeftSeats: number;
    flightDesc?: string;
    flightImages: string[];
    flightViews: number;
    flightLikes: number;
    createdAt: Date;
    updatedAt: Date;
}

export interface FlightInquiry {
    order: string;
    page: number;
    limit: number;
    flightCollection?: FlightCollection;
    flightClass?: FlightClass;
    flightFrom?: string;
    flightTo?: string;
    date?: string; // YYYY-MM-DD
    search?: string;
}

export interface FlightInput {
    flightStatus?: FlightStatus;
    flightCollection: FlightCollection;
    flightNumber: string;
    flightAirline: string;
    flightFrom: string;
    flightTo: string;
    departureAt: Date | string;
    arrivalAt: Date | string;
    flightClass?: FlightClass;
    flightBaggage?: FlightBaggage;
    flightPrice: number;
    flightLeftSeats: number;
    flightDesc?: string;
    flightImages?: string[];
}

export interface FlightUpdateInput {
    flightStatus?: FlightStatus;
    flightPrice?: number;
    flightLeftSeats?: number;
    flightDesc?: string;
}

export interface FlightCities {
    from: string[];
    to: string[];
}
