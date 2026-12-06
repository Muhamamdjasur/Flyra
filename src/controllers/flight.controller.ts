import { Request, Response } from "express";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { T } from "../libs/types/common";
import FlightService from "../models/Flight.service";
import { FlightInput, FlightInquiry } from "../libs/types/flight";
import { AdminRequest, ExtendedRequest } from "../libs/types/member";
import { FlightClass, FlightCollection } from "../libs/enums/flight.enum";
import { TIME_ZONE } from "../libs/config";

const flightService = new FlightService();

const flightController: T = {};

/** SPA */

flightController.getFlights = async (req: Request, res: Response) => {
    try {
        console.log("getFlights");
        const { page, limit, order, flightCollection, flightClass, flightFrom, flightTo, date, search } = req.query;
        const inquiry: FlightInquiry = {
            order: order ? String(order) : "createdAt",
            page: Number(page) || 1,
            limit: Number(limit) || 10,
        };
        if (flightCollection) inquiry.flightCollection = String(flightCollection) as FlightCollection;
        if (flightClass) inquiry.flightClass = String(flightClass) as FlightClass;
        if (flightFrom) inquiry.flightFrom = String(flightFrom);
        if (flightTo) inquiry.flightTo = String(flightTo);
        if (date) inquiry.date = String(date);
        if (search) inquiry.search = String(search);

        const result = await flightService.getFlights(inquiry);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getFlights:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

flightController.getCities = async (req: Request, res: Response) => {
    try {
        console.log("getCities");
        const result = await flightService.getCities();

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getCities:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

flightController.getFlight = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("getFlight");
        const { id } = req.params;
        const memberId = req.member?._id ?? null,
            result = await flightService.getFlight(memberId, String(id));

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getFlight:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

flightController.likeFlight = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("likeFlight");
        const result = await flightService.likeFlight(req.member._id, String(req.params.id));

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, likeFlight:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

flightController.getLikedFlights = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("getLikedFlights");
        const result = await flightService.getLikedFlights(req.member._id);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getLikedFlights:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

/** SSR */

flightController.getAllFlights = async (req: Request, res: Response) => {
    try {
        console.log("getAllFlights");
        const flights = await flightService.getAllFlights();

        res.render("flights", { flights: flights, timeZone: TIME_ZONE });
    } catch (err) {
        console.log("Error, getAllFlights:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

flightController.createNewFlight = async (req: AdminRequest, res: Response) => {
    try {
        console.log("createNewFlight");
        if (!req.files?.length)
            throw new Errors(HttpCode.BAD_REQUEST, Message.FULFILL_INPUTS);

        const data: FlightInput = req.body;
        data.flightImages = req.files.map((ele) => ele.path.replace(/\\/g, "/"));

        await flightService.createNewFlight(data);

        res.send(`<script> alert("Flight Created Successfully!"); window.location.replace('/admin/flight/all') </script>`);
    } catch (err) {
        console.log("Error, createNewFlight:", err);
        const message =
            err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
        res.send(`<script> alert("${message}"); window.location.replace('/admin/flight/all') </script>`);
    }
};

flightController.editFlight = async (req: AdminRequest, res: Response) => {
    try {
        console.log("editFlight");
        const data: FlightInput = req.body;
        data.flightImages = (req.files ?? []).map((ele) => ele.path.replace(/\\/g, "/"));

        await flightService.editFlight(String(req.params.id), data);

        res.send(`<script> alert("Flight Updated Successfully!"); window.location.replace('/admin/flight/all') </script>`);
    } catch (err) {
        console.log("Error, editFlight:", err);
        const message =
            err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
        res.send(`<script> alert("${message}"); window.location.replace('/admin/flight/all') </script>`);
    }
};

flightController.deleteFlight = async (req: Request, res: Response) => {
    try {
        console.log("deleteFlight");
        const result = await flightService.deleteFlight(String(req.params.id));

        res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
        console.log("Error, deleteFlight:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

flightController.updateChosenFlight = async (req: Request, res: Response) => {
    try {
        console.log("updateChosenFlight");
        const result = await flightService.updateChosenFlight(String(req.params.id), req.body);

        res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
        console.log("Error, updateChosenFlight:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

export default flightController;
