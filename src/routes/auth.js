import express from 'express';
import { User } from '../models/user.js';
import { validateSignUpData } from '../utils/validation.js';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';

const authRouter = express.Router();

authRouter.post("/signup", async (req, res) => {
    try {

        validateSignUpData(req);
        const { firstName, lastName, emailId, password, age, gender, photoUrl, about, skills } = req.body
        const passwordHash = await bcrypt.hash(password, 10)
        console.log(passwordHash);
        const user = new User({
            firstName,
            lastName,
            emailId,
            password: passwordHash,
            age,
            gender: gender || undefined,
            photoUrl: photoUrl || undefined,
            about: about || undefined,
            skills,
        });
        await user.save();
        res.status(200).json({ success: true, message: 'User created successfully' });
    } catch (err) {
        res.status(400).json({ success: false, error: err.message });
    }

});

authRouter.post("/login", async (req, res) => {
    try {
        console.log("hi login")
        const { emailId } = req.body;

        const user = await User.findOne({ emailId: emailId });
        if (!user) {
            throw new Error("user not found");
        }
        const isPasswordValid = await bcrypt.compare(req.body.password, user.password);
        const { password, ...userdetails } = user.toObject();
        if (isPasswordValid) {
            const token = await jwt.sign({ _id: user._id }, process.env.JWT_TOKEN, {
                expiresIn: '1h'
            });
            res.cookie("token", token);
            res.status(200).json({ success: true, message: 'Login successful', data: userdetails });
        }
        else {
            throw new Error("Invalid credentials");
        }
    }
    catch (err) {
        res.status(400).send("error: " + err.message);
    }
})

authRouter.post("/logout", async (req, res) => {
    res.cookie('token', null, {
        expires: new Date(Date.now())
    });
    res.status(200).json({ success: true, message: 'Logout successful' });
})

export default authRouter;
