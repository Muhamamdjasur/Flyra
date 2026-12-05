import express from "express";
const routerAdmin = express.Router();

/** Airline */
routerAdmin.get("/", (req, res) => {
    res.send("Flyra admin");
});

/** Flight */

/** User */

export default routerAdmin;
