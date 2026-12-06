import { PassengerGender } from "../enums/passenger.enum";

export interface Passenger {
    firstName: string;
    lastName: string;
    gender: PassengerGender;
    birthDate: string; // YYYY-MM-DD
    nationality: string;
    passportNumber: string;
    passportExpiry: string; // YYYY-MM-DD
    ticketNumber?: string; // given after the payment
}

export type PassengerInput = Omit<Passenger, "ticketNumber">;
