import express from 'express';
import { userAuth } from '../middlewares/auth.js';
import ChatModel from '../models/chat.js';

const chatRouter = express.Router();

chatRouter.get("/chat/:targetUserId", userAuth, async (req, res) => {
    const { targetUserId } = req.params;
    const userId = req.user._id;

    try {
        let chat = await ChatModel.findOne({
            participants: { $all: [userId, targetUserId] }
        }).populate({
            path: "participants",
            select: "firstName lastName"
        });
        console.log(chat)
        if (!chat) {
            chat = new ChatModel({
                participants: [userId, targetUserId],
                messages: []
            });
            await chat.save();
        }
        const nameById = new Map(
            chat.participants.map((p) => [
                p._id.toString(),
                p.firstName ? `${p.firstName} ${p.lastName ?? ''}`.trim() : 'Unknown',
            ]),
        );
        const messages = chat.messages.map((m) => ({
            senderId: m.senderId.toString(),
            senderName: nameById.get(m.senderId.toString()) ?? 'Unknown',
            message: m.message,
            createdAt: m.createdAt,
        }));
        res.json({ success: true, data: messages });
    } catch (err) {
        return res.status(500).json({ success: false, message: "Internal Server Error" });
    }
});

export default chatRouter;