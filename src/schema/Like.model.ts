import mongoose, { Schema } from "mongoose";
import { LikeGroup } from "../libs/enums/like.enum";

const likeSchema = new Schema(
    {
        likeGroup: {
            type: String,
            enum: LikeGroup,
            required: true,
        },
        memberId: {
            type: Schema.Types.ObjectId,
            ref: "Member",
            required: true,
        },
        likeRefId: {
            type: Schema.Types.ObjectId,
            required: true,
        },
    },
    { timestamps: true } // updatedAt, createdAt
);

// one like per member per target
likeSchema.index({ memberId: 1, likeRefId: 1, likeGroup: 1 }, { unique: true });

export default mongoose.model("Like", likeSchema);
