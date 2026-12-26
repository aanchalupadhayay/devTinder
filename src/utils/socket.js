import { Server } from 'socket.io';
import crypto from 'crypto';
import ChatModel from '../models/chat.js';

const getSecretRoomId = (userId, targetUserId) => {
    return crypto.createHash('sha256')
        .update([userId, targetUserId].sort().join("_")).digest("hex");
}

export const initializeSocket = (server) => {

    const io = new Server(server, {
        cors: {
            origin: process.env.FRONTEND_URL,
            credentials: true
        }
    });

    io.on("connection", (socket) => {
        socket.on("joinChat", ({ userId, targetUserId }) => {
            const roomId = getSecretRoomId(userId, targetUserId);
            socket.join(roomId);
        });
        socket.on("sendMessage", async ({ userId, targetUserId, message, senderName }) => {
            //save messafe to DB
            try {
                const roomId = getSecretRoomId(userId, targetUserId);
                const createdAt = new Date().toISOString();

                let chat = await ChatModel.findOne({
                    participants: { $all: [userId, targetUserId] }
                });
                if (!chat) {
                    chat = new ChatModel({
                        participants: [userId, targetUserId],
                        messages: [],
                    });
                }

                chat.messages.push({
                    senderId: userId,
                    message,
                });
                await chat.save();
                io.to(roomId).emit("messageReceived", {
                    userId,
                    targetUserId,
                    message,
                    senderName,
                    createdAt,
                });
            } catch (error) {
                console.log(error);
            }
        });
        socket.on("disconnect", () => { });
    });
}
