import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common";
import MemberService from "../models/Member.service";
import { AdminRequest, LoginInput, MemberInput } from "../libs/types/member";
import { MemberType } from "../libs/enums/member.enum";
import Errors, { HttpCode, Message } from "../libs/Errors";

const memberService = new MemberService();

const agencyController: T = {};

const alertAndGo = (res: Response, message: string, url: string) =>
    res.send(`<script> alert("${message}"); window.location.replace('${url}') </script>`);

agencyController.goHome = (req: Request, res: Response) => {
    try {
        console.log("goHome");
        res.render("home");
    } catch (err) {
        console.log("Error, goHome:", err);
    }
};

agencyController.getSignup = (req: Request, res: Response) => {
    try {
        console.log("getSignup Page");
        res.render("signup");
    } catch (err) {
        console.log("Error, getSignup:", err);
        res.redirect("/admin");
    }
};

agencyController.getLogin = (req: Request, res: Response) => {
    try {
        console.log("getLogin Page");
        res.render("login");
    } catch (err) {
        console.log("Error, getLogin:", err);
        res.redirect("/admin");
    }
};

agencyController.processSignup = async (req: AdminRequest, res: Response) => {
    try {
        console.log("processSignup");
        const file = req.file;
        if (!file) throw new Errors(HttpCode.BAD_REQUEST, Message.FULFILL_INPUTS);

        const { memberNick, memberPhone, memberPassword } = req.body;
        const newMember: MemberInput = {
            memberNick,
            memberPhone,
            memberPassword,
            memberImage: file.path.replace(/\\/g, "/"),
            memberType: MemberType.AGENCY,
        };
        const result = await memberService.processSignup(newMember);

        req.session.member = result;
        req.session.save(function () {
            res.redirect("/admin/flight/all");
        });
    } catch (err) {
        console.log("Error, processSignup:", err);
        const message =
            err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
        alertAndGo(res, message, "/admin/signup");
    }
};

agencyController.processLogin = async (req: AdminRequest, res: Response) => {
    try {
        console.log("processLogin");
        const input: LoginInput = req.body;
        const result = await memberService.processLogin(input);

        req.session.member = result;
        req.session.save(function () {
            res.redirect("/admin/flight/all");
        });
    } catch (err) {
        console.log("Error, processLogin:", err);
        const message =
            err instanceof Errors ? err.message : Message.SOMETHING_WENT_WRONG;
        alertAndGo(res, message, "/admin/login");
    }
};

agencyController.logout = (req: AdminRequest, res: Response) => {
    try {
        console.log("logout");
        req.session.destroy(function () {
            res.redirect("/admin");
        });
    } catch (err) {
        console.log("Error, logout:", err);
        res.redirect("/admin");
    }
};

agencyController.getUsers = async (req: Request, res: Response) => {
    try {
        console.log("getUsers");
        const result = await memberService.getUsers();

        res.render("users", { users: result });
    } catch (err) {
        console.log("Error, getUsers:", err);
        res.redirect("/admin");
    }
};

agencyController.updateChosenUser = async (req: Request, res: Response) => {
    try {
        console.log("updateChosenUser");
        const result = await memberService.updateChosenUser(req.body);

        res.status(HttpCode.OK).json({ data: result });
    } catch (err) {
        console.log("Error, updateChosenUser:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

agencyController.checkAuthSession = (req: AdminRequest, res: Response) => {
    try {
        console.log("checkAuthSession");
        if (req.session?.member) res.json({ memberNick: req.session.member.memberNick });
        else res.status(HttpCode.UNAUTHORIZED).json({ message: Message.NOT_AUTHENTICATED });
    } catch (err) {
        console.log("Error, checkAuthSession:", err);
        res.status(Errors.standard.code).json(Errors.standard);
    }
};

agencyController.verifyAgency = (
    req: AdminRequest,
    res: Response,
    next: NextFunction
) => {
    if (req.session?.member?.memberType === MemberType.AGENCY) {
        req.member = req.session.member;
        next();
    } else alertAndGo(res, Message.NOT_AUTHENTICATED, "/admin/login");
};

export default agencyController;
