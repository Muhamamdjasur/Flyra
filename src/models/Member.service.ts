import MemberModel from "../schema/Member.model";
import { LoginInput, Member, MemberInput, MemberUpdateInput } from "../libs/types/member";
import Errors, { HttpCode, Message } from "../libs/Errors";
import { MemberStatus, MemberType } from "../libs/enums/member.enum";
import * as bcrypt from "bcryptjs";
import { shapeIntoMongooseObjectId } from "../libs/config";

class MemberService {
    private readonly memberModel;

    constructor() {
        this.memberModel = MemberModel;
    }

    /** SPA */

    public async signup(input: MemberInput): Promise<Member> {
        const { memberNick, memberPhone, memberPassword } = input;
        if (!memberNick || !memberPhone || !memberPassword)
            throw new Errors(HttpCode.BAD_REQUEST, Message.FULFILL_INPUTS);

        // memberType, status and points are never taken from the client
        const data: MemberInput = {
            memberNick: String(memberNick),
            memberPhone: String(memberPhone),
            memberPassword: await this.hashPassword(String(memberPassword)),
            memberType: MemberType.USER,
        };

        try {
            const result = await this.memberModel.create(data);
            const member = result.toObject() as unknown as Member;
            delete member.memberPassword;
            return member;
        } catch (err) {
            console.log("Error, model:signup", err);
            throw new Errors(HttpCode.BAD_REQUEST, Message.USED_NICK_PHONE);
        }
    }

    public async login(input: LoginInput): Promise<Member> {
        const member = await this.memberModel
            .findOne(
                {
                    memberNick: String(input.memberNick),
                    memberStatus: { $ne: MemberStatus.DELETE },
                },
                { memberNick: 1, memberPassword: 1, memberStatus: 1 }
            )
            .exec();
        if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);
        else if (member.memberStatus === MemberStatus.BLOCK)
            throw new Errors(HttpCode.FORBIDDEN, Message.BLOCKED_USER);

        const isMatch = await bcrypt.compare(
            String(input.memberPassword),
            member.memberPassword as string
        );
        if (!isMatch) throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);

        return (await this.memberModel.findById(member._id).lean().exec()) as unknown as Member;
    }

    public async getMemberDetail(member: Member): Promise<Member> {
        const memberId = shapeIntoMongooseObjectId(member._id);
        const result = await this.memberModel
            .findOne({ _id: memberId, memberStatus: MemberStatus.ACTIVE })
            .lean()
            .exec();
        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result as unknown as Member;
    }

    public async updateMember(member: Member, input: MemberUpdateInput): Promise<Member> {
        const memberId = shapeIntoMongooseObjectId(member._id);

        // only these fields can be changed by the user himself
        const data: Record<string, string> = {};
        const allowed = ["memberNick", "memberPhone", "memberAddress", "memberDesc", "memberImage"] as const;
        allowed.forEach((key) => {
            if (input[key]) data[key] = String(input[key]);
        });

        try {
            const result = await this.memberModel
                .findByIdAndUpdate(memberId, data, { new: true })
                .lean()
                .exec();
            if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
            return result as unknown as Member;
        } catch (err) {
            console.log("Error, model:updateMember", err);
            throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);
        }
    }

    public async getTopUsers(): Promise<Member[]> {
        const result = await this.memberModel
            .find({
                memberType: MemberType.USER,
                memberStatus: MemberStatus.ACTIVE,
                memberPoints: { $gte: 1 },
            })
            .sort({ memberPoints: "desc" })
            .limit(4)
            .lean()
            .exec();

        return result as unknown as Member[];
    }

    public async addUserPoint(member: Member, point: number): Promise<void> {
        const memberId = shapeIntoMongooseObjectId(member._id);
        await this.memberModel
            .findOneAndUpdate(
                { _id: memberId, memberType: MemberType.USER },
                { $inc: { memberPoints: point } }
            )
            .exec();
    }

    public async getAgency(): Promise<Member> {
        const result = await this.memberModel
            .findOne({ memberType: MemberType.AGENCY })
            .lean()
            .exec();
        if (!result) throw new Errors(HttpCode.NOT_FOUND, Message.NO_DATA_FOUND);

        return result as unknown as Member;
    }

    /** SSR */

    public async processSignup(input: MemberInput): Promise<Member> {
        const exist = await this.memberModel
            .findOne({ memberType: MemberType.AGENCY })
            .exec();
        if (exist) throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);

        input.memberPassword = await this.hashPassword(String(input.memberPassword));

        try {
            const result = await this.memberModel.create(input);
            const member = result.toObject() as unknown as Member;
            delete member.memberPassword;
            return member;
        } catch (err) {
            console.log("Error, model:processSignup", err);
            throw new Errors(HttpCode.BAD_REQUEST, Message.CREATE_FAILED);
        }
    }

    public async processLogin(input: LoginInput): Promise<Member> {
        const member = await this.memberModel
            .findOne(
                { memberNick: String(input.memberNick), memberType: MemberType.AGENCY },
                { memberNick: 1, memberPassword: 1 }
            )
            .exec();
        if (!member) throw new Errors(HttpCode.NOT_FOUND, Message.NO_MEMBER_NICK);

        const isMatch = await bcrypt.compare(
            String(input.memberPassword),
            member.memberPassword as string
        );
        if (!isMatch) throw new Errors(HttpCode.UNAUTHORIZED, Message.WRONG_PASSWORD);

        return (await this.memberModel.findById(member._id).lean().exec()) as unknown as Member;
    }

    public async getUsers(): Promise<Member[]> {
        const result = await this.memberModel
            .find({ memberType: MemberType.USER })
            .sort({ createdAt: -1 })
            .lean()
            .exec();

        return result as unknown as Member[];
    }

    public async updateChosenUser(input: MemberUpdateInput): Promise<Member> {
        const memberId = shapeIntoMongooseObjectId(input._id);
        const result = await this.memberModel
            .findOneAndUpdate(
                { _id: memberId, memberType: MemberType.USER },
                { memberStatus: input.memberStatus },
                { new: true, runValidators: true }
            )
            .lean()
            .exec();
        if (!result) throw new Errors(HttpCode.BAD_REQUEST, Message.UPDATE_FAILED);

        return result as unknown as Member;
    }

    private async hashPassword(password: string): Promise<string> {
        const salt = await bcrypt.genSalt();
        return bcrypt.hash(password, salt);
    }
}

export default MemberService;
