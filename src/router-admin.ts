import express from "express";
const routerAdmin = express.Router();
import agencyController from "./controllers/agency.controller";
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
