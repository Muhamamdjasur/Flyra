import express from "express";
const routerAdmin = express.Router();
import agencyController from "./controllers/agency.controller";
import flightController from "./controllers/flight.controller";
import bookingController from "./controllers/booking.controller";
import makeUploader from "./libs/utils/uploader";

/** Agency */
routerAdmin.get("/", agencyController.goHome);
routerAdmin
    .get("/login", agencyController.getLogin)
    .post("/login", agencyController.processLogin);
routerAdmin
    .get("/signup", agencyController.getSignup)
    .post(
        "/signup",
        makeUploader("members").single("memberImage"),
        agencyController.processSignup
    );
routerAdmin.get("/logout", agencyController.logout);
routerAdmin.get("/check-me", agencyController.checkAuthSession);

/** Flight */
routerAdmin.get(
    "/flight/all",
    agencyController.verifyAgency,
    flightController.getAllFlights
);
routerAdmin.post(
    "/flight/create",
    agencyController.verifyAgency,
    makeUploader("flights").array("flightImages", 5),
    flightController.createNewFlight
);
routerAdmin.post(
    "/flight/edit/:id",
    agencyController.verifyAgency,
    makeUploader("flights").array("flightImages", 5),
    flightController.editFlight
);
routerAdmin.post(
    "/flight/delete/:id",
    agencyController.verifyAgency,
    flightController.deleteFlight
);
routerAdmin.post(
    "/flight/:id",
    agencyController.verifyAgency,
    flightController.updateChosenFlight
);

/** Booking */
routerAdmin.get(
    "/booking/all",
    agencyController.verifyAgency,
    bookingController.getAllBookings
);

/** User */
routerAdmin.get(
    "/user/all",
    agencyController.verifyAgency,
    agencyController.getUsers
);
routerAdmin.post(
    "/user/edit",
    agencyController.verifyAgency,
    agencyController.updateChosenUser
);

export default routerAdmin;
