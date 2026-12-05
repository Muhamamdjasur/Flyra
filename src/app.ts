import "dotenv/config";

import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import path from "path";
import morgan from "morgan";
import cookieParser from "cookie-parser";

import router from "./router";
import routerAdmin from "./router-admin";
import { MORGAN_FORMAT } from "./libs/config";
import Errors, { HttpCode, Message } from "./libs/Errors";

/** 1-ENTRANCE **/
const app = express();
app.use(cors({ credentials: true, origin: true }));
app.use(express.static(path.join(__dirname, "public")));
app.use("/uploads", express.static("./uploads"));
app.use(express.urlencoded({ extended: true }));
app.use(express.json());
app.use(cookieParser());
app.use(morgan(MORGAN_FORMAT));

/** 2-SESSIONS **/

/** 3-VIEWS **/
app.set("views", path.join(__dirname, "views"));
app.set("view engine", "ejs");

/** 4-ROUTERS **/
app.use("/admin", routerAdmin);  // EJS
app.use("/", router);            // REACT

/** 5-ERRORS (uploader and wrong request body) **/
app.use(function (err: any, req: Request, res: Response, next: NextFunction) {
    console.log("Error, app:", err);
    const error = err instanceof Errors
        ? err
        : new Errors(HttpCode.BAD_REQUEST, Message.SOMETHING_WENT_WRONG);
    res.status(error.code).json(error);
});

export default app;
