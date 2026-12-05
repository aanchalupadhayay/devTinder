import mongoose from "mongoose";

const mongo_uri = process.env.MONGO_URI;

export const connectDB = async () => {
    await mongoose.connect(mongo_uri);
};
