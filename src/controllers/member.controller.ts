import { NextFunction, Request, Response } from "express";
import { T } from "../libs/types/common";
import MemberService from "../models/Member.service";
import AuthService from "../models/Auth.service";
import { ExtendedRequest, LoginInput, Member, MemberInput, MemberUpdateInput } from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { AUTH_TIMER } from "../libs/config";
import { MemberStatus } from "../libs/enums/member.enum";

const memberService = new MemberService();
const authService = new AuthService();

const memberController: T = {};

const setTokenCookie = async (res: Response, member: Member): Promise<string> => {
    const token = await authService.createToken(member);
    res.cookie("accessToken", token, {
        maxAge: AUTH_TIMER * 3600 * 1000,
        httpOnly: false,
    });
    return token;
};

/** token => member from database (blocked or deleted members are rejected) **/
const findAuthMember = async (req: Request): Promise<Member | null> => {
    const token = req.cookies["accessToken"];
    if (!token) return null;
    const payload = await authService.checkAuth(token);
    const member = await memberService.getMemberDetail(payload);
    return member.memberStatus === MemberStatus.ACTIVE ? member : null;
};

memberController.getAgency = async (req: Request, res: Response) => {
    try {
        console.log("getAgency");
        const result = await memberService.getAgency();

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getAgency:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.signup = async (req: Request, res: Response) => {
    try {
        console.log("signup");
        const input: MemberInput = req.body,
            result: Member = await memberService.signup(input),
            token = await setTokenCookie(res, result);

        res.status(HttpCode.CREATED).json({ member: result, accessToken: token });
    } catch (err) {
        console.log("Error, signup:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.login = async (req: Request, res: Response) => {
    try {
        console.log("login");
        const input: LoginInput = req.body,
            result = await memberService.login(input),
            token = await setTokenCookie(res, result);

        res.status(HttpCode.OK).json({ member: result, accessToken: token });
    } catch (err) {
        console.log("Error, login:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.logout = (req: ExtendedRequest, res: Response) => {
    try {
        console.log("logout");
        res.cookie("accessToken", null, { maxAge: 0, httpOnly: true });
        res.status(HttpCode.OK).json({ logout: true });
    } catch (err) {
        console.log("Error, logout:", err);
        res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.getMemberDetail = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("getMemberDetail");
        const result = await memberService.getMemberDetail(req.member);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getMemberDetail:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.updateMember = async (req: ExtendedRequest, res: Response) => {
    try {
        console.log("updateMember");
        const input: MemberUpdateInput = req.body;
        delete input.memberImage;
        if (req.file) input.memberImage = req.file.path.replace(/\\/g, "/");

        const result = await memberService.updateMember(req.member, input);

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, updateMember:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.getTopUsers = async (req: Request, res: Response) => {
    try {
        console.log("getTopUsers");
        const result = await memberService.getTopUsers();

        res.status(HttpCode.OK).json(result);
    } catch (err) {
        console.log("Error, getTopUsers:", err);
        if (err instanceof Errors) res.status(err.code).json(err);
        else res.status(Errors.standard.code).json(Errors.standard);
    }
};

memberController.verifyAuth = async (
    req: ExtendedRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const member = await findAuthMember(req);
        if (!member)
            throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
        req.member = member;

        next();
    } catch (err) {
        console.log("Error, verifyAuth:", err);
        const error = new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
        res.status(error.code).json(error);
    }
};

memberController.retrieveAuth = async (
    req: ExtendedRequest,
    res: Response,
    next: NextFunction
) => {
    try {
        const member = await findAuthMember(req);
        if (member) req.member = member;
    } catch (err) {
        console.log("Error, retrieveAuth:", err);
    }
    next();
};

export default memberController;
