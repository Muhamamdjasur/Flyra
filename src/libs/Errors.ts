export enum HttpCode {
    OK = 200,
    CREATED = 201,
    NOT_MODIFIED = 304,
    BAD_REQUEST = 400,
    UNAUTHORIZED = 401,
    FORBIDDEN = 403,
    NOT_FOUND = 404,
    INTERNAL_SERVER_ERROR = 500,
}

export enum Message {
    SOMETHING_WENT_WRONG = "Something went wrong!",
    NO_DATA_FOUND = "No data is found!",
    CREATE_FAILED = "Create is failed!",
    UPDATE_FAILED = "Update is failed!",

    USED_NICK_PHONE = "You are inserting already used nick or phone!",
    TOKEN_CREATION_FAILED = "Token creation error!",
    NO_MEMBER_NICK = "No member with that member nick!",
    BLOCKED_USER = "You have been blocked, solve it yourself",
    WRONG_PASSWORD = "Wrong password, Please try again!",
    NOT_AUTHENTICATED = "You are not authenticated, Please login first!",
    FULFILL_INPUTS = "Please fulfill all inputs!",
    ONLY_IMAGES = "Only images with jpg, jpeg, png format allowed!",

    WRONG_FLIGHT_TIME = "Arrival time must be after departure time!",
    SAME_CITY = "Departure and arrival cities must be different!",
    NO_SEATS = "Not enough seats or the flight is not available!",
    WRONG_BOOKING_STATUS = "This booking status change is not allowed!",

    CONTACT = "Please write a correct contact email and phone!",
    PASSENGER_COUNT = "Passenger details are needed for every ticket!",
    PASSENGER_NAME = "Write passenger names in Latin letters, like in the passport!",
    PASSENGER_GENDER = "Please choose passenger gender!",
    PASSENGER_NATIONALITY = "Please write passenger nationality!",
    PASSENGER_BIRTH = "Passenger birth date is wrong!",
    PASSPORT_NUMBER = "Passport number must be 6-9 Latin letters or digits!",
    PASSPORT_EXPIRED = "Passport must be valid on the flight date (and 6 more months for international flights)!",
    SAME_PASSPORT = "One passport can be used only once on a flight!",
    NO_ADULT = "At least one passenger on each flight must be 18 years old or older!",
    PASSPORT_BOOKED = "This passport is already booked on this flight!",
    PAYMENT_TIME_OVER = "Payment time is over, the booking was cancelled!",
    PAYMENT_METHOD = "Please choose a payment method!",
    ALREADY_PAID = "This booking is already paid or cancelled!",

    FLIGHT_HAS_BOOKINGS = "This flight has active bookings, it can not be deleted. Set it to PAUSE instead!",
    FLIGHT_LOCKED = "This flight has active bookings: route and time can not be changed!",
}

class Errors extends Error {
    public code: HttpCode;
    public message: Message;

    static standard = {
        code: HttpCode.INTERNAL_SERVER_ERROR,
        message: Message.SOMETHING_WENT_WRONG
    }

    constructor(statusCode: HttpCode, statusMessage: Message) {
        super();
        this.code = statusCode;
        this.message = statusMessage;
    }
}

export default Errors;
