import express from 'express';
import 'dotenv/config';
import { connectDB } from './config/database.js';
import cookieParser from 'cookie-parser';
import requestRouter from './routes/requests.js';
import profileRouter from './routes/profile.js';
import authRouter from './routes/auth.js';


const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());
app.use(cookieParser());
app.use("/", authRouter);
app.use("/", profileRouter);
app.use("/", requestRouter);

connectDB()
    .then(() => {
        console.log("database connection established");
        app.listen(port, () => {
            console.log(`server is successfully listening on port ${port}`);
        });
    })
    .catch((err) => {
        console.log("database cannot be connected");
    });


