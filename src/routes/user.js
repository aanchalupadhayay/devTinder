import express from 'express';
import { userAuth } from '../middlewares/auth.js';
import ConnectionRequestModel, { connectionRequestSchema } from '../models/connectionRequest.js';

const userRouter = express.Router();

const USER_SAFE_DATA = "firstName lastName photourl age gender about skills";

userRouter.get("/user/requests/received", userAuth, async (req, res) => {
    try {
        const loggedUser = req.user;
        const connectionRequests = await ConnectionRequestModel.find({
            toUserId: loggedUser._id,
            status: "interested"
        }).populate(
            "fromUserId", USER_SAFE_DATA
        );
        res.json({
            message: "data fetched successfully",
            data: connectionRequests
        });
    }
    catch (err) {
        res.status(400).send("Error:" + err.message);
    }
})

userRouter.get("/user/connections", userAuth, async (req, res) => {
    try {
        const loggedInUser = req.user;
        const connectionRequests = await ConnectionRequestModel.find({
            $or: [
                { toUserId: loggedInUser, status: "accepted" },
                { fromUserId: loggedInUser, status: "accepted" }
            ]
        }).populate("fromUserId", USER_SAFE_DATA)
            .populate("toUserId", USER_SAFE_DATA);

        const data = connectionRequests.map((row) => {
            if (row.fromUserId._id.toString() === loggedInUser._id.toString()) {
                return row.toUserId;
            }
            return row.fromUserId;
        }
        );

        res.json({ message: " data fetched successfully", data })

    }
    catch (err) {
        res.status(400).send("error:" + err.message);
    }
})

export default userRouter;