import Errors, { HttpCode, Message } from "../Errors";
import { ADULT_AGE, PASSPORT_EXTRA_MONTHS } from "../config";
import { PassengerGender } from "../enums/passenger.enum";
import { Passenger, PassengerInput } from "../types/passenger";

const NAME = /^[A-Z][A-Z' -]{0,39}$/; // like in the passport: JASUR, O'NEIL
const PASSPORT = /^[A-Z0-9]{6,9}$/; // AA1234567
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const PHONE = /^\+?[0-9 -]{7,20}$/;

const fail = (message: Message) => new Errors(HttpCode.BAD_REQUEST, message);

/** "2030-05-01" => Date (UTC midnight), wrong text => null **/
const toDate = (value: string): Date | null => {
    if (!DATE.test(value)) return null;
    const date = new Date(`${value}T00:00:00Z`);
    return isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value ? null : date;
};

const addMonths = (date: Date, months: number): Date => {
    const result = new Date(date);
    result.setUTCMonth(result.getUTCMonth() + months);
    return result;
};

/** full years between birth and a day **/
export const ageOn = (birth: Date, day: Date): number => {
    let age = day.getUTCFullYear() - birth.getUTCFullYear();
    const birthday = new Date(Date.UTC(day.getUTCFullYear(), birth.getUTCMonth(), birth.getUTCDate()));
    if (day < birthday) age--;
    return age;
};

export const checkContact = (email: string, phone: string) => {
    if (!EMAIL.test(String(email ?? "").trim()) || !PHONE.test(String(phone ?? "").trim()))
        throw fail(Message.CONTACT);
    return { contactEmail: String(email).trim().toLowerCase(), contactPhone: String(phone).trim() };
};

/**
 * passengers of one flight:
 * - one passenger for every ticket
 * - names in Latin letters, passport 6-9 letters or digits
 * - passport valid on the flight day (+6 months for international flights)
 * - one passport only once, at least one adult
 */
export const checkPassengers = (
    input: PassengerInput[],
    quantity: number,
    departureAt: Date,
    international: boolean
): Passenger[] => {
    if (!Array.isArray(input) || input.length !== quantity) throw fail(Message.PASSENGER_COUNT);

    const passengers: Passenger[] = input.map((item) => {
        const firstName = String(item?.firstName ?? "").trim().toUpperCase(),
            lastName = String(item?.lastName ?? "").trim().toUpperCase(),
            nationality = String(item?.nationality ?? "").trim(),
            passportNumber = String(item?.passportNumber ?? "").replace(/\s/g, "").toUpperCase(),
            birthDate = String(item?.birthDate ?? ""),
            passportExpiry = String(item?.passportExpiry ?? "");

        if (!NAME.test(firstName) || !NAME.test(lastName)) throw fail(Message.PASSENGER_NAME);
        if (!Object.values(PassengerGender).includes(item?.gender)) throw fail(Message.PASSENGER_GENDER);
        if (nationality.length < 2 || nationality.length > 40) throw fail(Message.PASSENGER_NATIONALITY);

        const birth = toDate(birthDate);
        if (!birth || birth >= departureAt || ageOn(birth, departureAt) > 120)
            throw fail(Message.PASSENGER_BIRTH);

        if (!PASSPORT.test(passportNumber)) throw fail(Message.PASSPORT_NUMBER);
        const expiry = toDate(passportExpiry);
        const validUntil = international ? addMonths(departureAt, PASSPORT_EXTRA_MONTHS) : departureAt;
        if (!expiry || expiry < new Date(validUntil.toISOString().slice(0, 10) + "T00:00:00Z"))
            throw fail(Message.PASSPORT_EXPIRED);

        return { firstName, lastName, gender: item.gender, birthDate, nationality, passportNumber, passportExpiry };
    });

    const passports = passengers.map((ele) => ele.passportNumber);
    if (new Set(passports).size !== passports.length) throw fail(Message.SAME_PASSPORT);

    const adult = passengers.some(
        (ele) => ageOn(toDate(ele.birthDate) as Date, departureAt) >= ADULT_AGE
    );
    if (!adult) throw fail(Message.NO_ADULT);

    return passengers;
};
