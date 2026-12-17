import express from 'express';
import { userAuth } from '../middlewares/auth.js';
import ConnectionRequestModel from '../models/connectionRequest.js';
import { User } from '../models/user.js';

const requestRouter = express.Router();

requestRouter.post("/request/send/:status/:toUserId", userAuth, async (req, res) => {
    try {
        const fromUserId = req.user._id;
        const toUserId = req.params.toUserId;
        const status = req.params.status;

        const allowedStatus = ["ignored", "interested"];

        if (!allowedStatus.includes(status)) {
            return res.
                status(400)
                .json({ message: "invalid status" + status })
        }

        const toUser = await User.findById(toUserId);
        if (!toUser) {
            return res
                .status(404)
                .json({ message: "user not found" });
        }

        const existingConnectionRequest = await ConnectionRequestModel.findOne({
            $or: [
                { fromUserId, toUserId },
                { fromUserId: toUserId, toUserId: fromUserId },
            ]
        })
        if (existingConnectionRequest) {
            return res
                .status(400)
                .json({ message: "Connection request already exists" });
        }
        const connectionRequest = new ConnectionRequestModel({
            fromUserId,
            toUserId,
            status
        });

        const data = await connectionRequest.save();
        res.json({
            message: `${req.user.firstName} marked ${toUser.firstName} as ${status}`,
            data
        });

    } catch (err) {
        res.status(400).send("Error:" + err.message);
    }
})

requestRouter.post("/request/review/:status/:requestId", userAuth, async (req, res) => {
    try {
        const loggedUser = req.user;
        const { status, requestId } = req.params;

        const allowedStatus = ["accepted", "rejected"];
        if (!allowedStatus.includes(status)) {
            return res.status(400).json({ message: " Status not allowed" });
        }
        const connectionRequest = await ConnectionRequestModel.findOne({
            _id: requestId,
            toUserId: loggedUser._id,
            status: "interested"
        });
        if (!connectionRequest) {
            return res
                .status(404)
                .json({ message: "Connection request not found" });
        }
        connectionRequest.status = status;

        const data = await connectionRequest.save();

        res.json({
            message: `You ${status} the connection request`,
            data
        });
    }
    catch (err) {
        res.status(400).send("Error:" + err.message);
    }
})

export default requestRouter;