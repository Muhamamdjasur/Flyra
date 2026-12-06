import express from "express";
const router = express.Router();
import memberController from "./controllers/member.controller";
import flightController from "./controllers/flight.controller";
import bookingController from "./controllers/booking.controller";
import makeUploader from "./libs/utils/uploader";

/** Member */
router.get("/member/agency", memberController.getAgency);
router.post("/member/login", memberController.login);
router.post("/member/signup", memberController.signup);
router.post(
    "/member/logout",
    memberController.verifyAuth,
    memberController.logout
);
router.get(
    "/member/detail",
    memberController.verifyAuth,
    memberController.getMemberDetail
);
router.post(
    "/member/update",
    memberController.verifyAuth,
    makeUploader("members").single("memberImage"),
    memberController.updateMember
);
router.get("/member/top-users", memberController.getTopUsers);

/** Flight */
router.get("/flight/all", flightController.getFlights);
router.get("/flight/cities", flightController.getCities);
router.get(
    "/flight/liked",
    memberController.verifyAuth,
    flightController.getLikedFlights
);
router.post(
    "/flight/like/:id",
    memberController.verifyAuth,
    flightController.likeFlight
);
router.get(
    "/flight/:id",
    memberController.retrieveAuth,
    flightController.getFlight
);

/** Booking */
router.post(
    "/booking/create",
    memberController.verifyAuth,
    bookingController.createBooking
);
router.get(
    "/booking/all",
    memberController.verifyAuth,
    bookingController.getMyBookings
);
router.post(
    "/booking/update",
    memberController.verifyAuth,
    bookingController.updateBooking
);
router.post(
    "/booking/pay",
    memberController.verifyAuth,
    bookingController.payBooking
);
router.get(
    "/booking/:id",
    memberController.verifyAuth,
    bookingController.getBooking
);

export default router;
