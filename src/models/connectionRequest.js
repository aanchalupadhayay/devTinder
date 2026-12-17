import mongoose from "mongoose";

export const connectionRequestSchema = new mongoose.Schema(
    {
        fromUserId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            ref: "User"
        },
        toUserId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            ref: "User"
        },
        status: {
            type: String,
            required: true,
            enum: {
                values: ["pending", "ignored", "interested", "accepted", "rejected"],
                message: ' {VALUE} is not a valid status type',
            }
        }

    },
    { timestamps: true }
);

connectionRequestSchema.pre("save", async function () {
    const connectionRequest = this;
    if (connectionRequest.fromUserId.equals(connectionRequest.toUserId)) {
        throw new Error("fromUserId and toUserId cannot be same.");
    }
});

const ConnectionRequestModel = mongoose.model(
    "connectionRequest",
    connectionRequestSchema
);
export default ConnectionRequestModel;