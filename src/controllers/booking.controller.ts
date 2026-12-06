import { Request, Response } from "express";
import { TIME_ZONE } from "../libs/config";
import Errors, { HttpCode } from "../libs/Errors";
import { T } from "../libs/types/common";
import { ExtendedRequest } from "../libs/types/member";
import BookingService from "../models/Booking.service";
import { BookingStatus } from "../libs/enums/booking.enum";
import { BookingInput, BookingInquiry, BookingUpdateInput, PaymentInput } from "../libs/types/booking";

const bookingService = new BookingService();

const bookingController: T = {};

bookingController.createBooking = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("createBooking");
        const input: BookingInput = req.body;
        const result = await bookingService.createBooking(req.member, input);

        res.status(HttpCode.CREATED).json(result);
    } catch (err) {
        console.log("Error, createBooking:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

bookingController.getMyBookings = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("getMyBookings");
        const { page, limit, bookingStatus } = req.query;
        const inquiry: BookingInquiry = {
            page: Number(page) || 1,
            limit: Number(limit) || 10,
        };
        if (bookingStatus) inquiry.bookingStatus = String(bookingStatus) as BookingStatus;

        const result = await bookingService.getMyBookings(req.member, inquiry);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getMyBookings:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

bookingController.updateBooking = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("updateBooking");
        const input: BookingUpdateInput = req.body;
        const result = await bookingService.updateBooking(req.member, input);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, updateBooking:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

bookingController.getBooking = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("getBooking");
        const result = await bookingService.getBooking(req.member, String(req.params.id));

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getBooking:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

bookingController.payBooking = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("payBooking");
        const input: PaymentInput = req.body;
        const result = await bookingService.payBooking(req.member, input);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, payBooking:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

/** SSR */

bookingController.getAllBookings = async (req: Request, res: Response) => {
    try {
        console.log("getAllBookings");
        const bookings = await bookingService.getAllBookings();

        res.render("bookings", { bookings: bookings, timeZone: TIME_ZONE });
    } catch (err) {
        console.log("Error, getAllBookings:", err);
        res.redirect("/admin");
    }
};

export default bookingController;
