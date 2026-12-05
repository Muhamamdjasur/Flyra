import { AUTH_TIMER } from "../libs/config";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { Member } from "../libs/types/member";
import jwt from "jsonwebtoken";

class AuthService {
    private readonly secretToken: string;

    constructor() {
        this.secretToken = process.env.SECRET_TOKEN as string;
    }

    public createToken(payload: Member): Promise<string> {
        return new Promise((resolve, reject) => {
            const duration = `${AUTH_TIMER}h`;
            jwt.sign(
                { _id: String(payload._id), memberNick: payload.memberNick },
                this.secretToken,
                { expiresIn: duration },
                (err, token) => {
                    if (err || !token)
                        reject(
                            new Errors(
                                HttpCode.UNAUTHORIZED,
                                Message.TOKEN_CREATION_FAILED
                            )
                        );
                    else resolve(token as string);
                }
            );
        });
    }

    public async checkAuth(token: string): Promise<Member> {
        try {
            return jwt.verify(token, this.secretToken) as Member;
        } catch (err) {
            throw new Errors(HttpCode.UNAUTHORIZED, Message.NOT_AUTHENTICATED);
        }
    }
}

export default AuthService;
