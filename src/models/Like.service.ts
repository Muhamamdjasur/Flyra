import { LikeInput } from "../libs/types/like";
import LikeModel from "../schema/Like.model";

class LikeService {
    private readonly likeModel;

    constructor() {
        this.likeModel = LikeModel;
    }

    /** like <=> unlike: returns +1 or -1 for the like counter **/
    public async toggleLike(input: LikeInput): Promise<number> {
        const removed = await this.likeModel.findOneAndDelete(input).exec();
        if (removed) return -1;

        try {
            await this.likeModel.create(input);
            return 1;
        } catch (err: any) {
            // two clicks at the same time: the like is already there
            if (err?.code === 11000) return 0;
            throw err;
        }
    }

    public async getLikedRefIds(input: Omit<LikeInput, "likeRefId">) {
        const likes = await this.likeModel
            .find(input, { likeRefId: 1 })
            .sort({ createdAt: -1 })
            .lean()
            .exec();
        return likes.map((like) => like.likeRefId);
    }
}

export default LikeService;
