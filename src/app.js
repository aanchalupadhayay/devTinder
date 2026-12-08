import express from 'express';
import 'dotenv/config';
import { connectDB } from './config/database.js';
import { User } from './models/user.js';
import { validateSignUpData } from './utils/validation.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { userAuth } from './middlewares/auth.js';
import cookieParser from 'cookie-parser';


const app = express();
const port = process.env.PORT || 3000;
app.use(express.json());
app.use(cookieParser());

app.post("/signup", async (req, res) => {
    try {

        validateSignUpData(req);
        const { firstName, lastName, emailId, password } = req.body
        const passwordHash = await bcrypt.hash(password, 10)
        console.log(passwordHash);
        const user = new User({
            firstName,
            lastName,
            emailId,
            password: passwordHash
        });
        await user.save();
        res.send("user added successfully");
    } catch (err) {
        res.status(400).send(err.message);
    }

});

app.post("/login", async (req, res) => {
    try {
        console.log("hi login")
        const { emailId, password } = req.body;

        const user = await User.findOne({ emailId: emailId });
        if (!user) {
            throw new Error("user not found");
        }
        const isPasswordValid = await bcrypt.compare(password, user.password);
        if (isPasswordValid) {
            const token = await jwt.sign({ _id: user._id }, process.env.JWT_TOKEN, {
                expiresIn: '1h'
            });
            res.cookie("token", token);
            res.send("login successful");
        }
        else {
            throw new Error("Invalid credentials");
        }
    }
    catch (err) {
        res.status(400).send("error: " + err.message);
    }
})
app.get("/profile", userAuth, async (req, res) => {
    try {
        const user = req.user;
        res.send(user);
    } catch (err) {
        res.status(400).send("Error:" + err.message);
    }
});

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


