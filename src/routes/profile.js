import express from 'express';
import { userAuth } from '../middlewares/auth.js';
import { validateEditProfileData } from '../utils/validation.js';


const profileRouter = express.Router();

profileRouter.get("/profile", userAuth, async (req, res) => {
    try {
        const user = req.user;
        res.send(user);
    } catch (err) {
        res.status(400).send("Error:" + err.message);
    }
});

profileRouter.patch("/profile/edit", userAuth, async (req, res) => {
    try {
        if (!validateEditProfileData) {
            throw new Error("Invalid data");
        }
        const loggedInUser = req.user;
        Object.keys(req.body).forEach((key) => (loggedInUser[key] = req.body[key]));

        await loggedInUser.save();
        res.json({
            message: "Profile updated",
            data: loggedInUser
        });
    } catch (err) {
        res.status(400).send("Error:" + err.message);
    }
});

profileRouter.patch("/profile/password", userAuth, async (req, res) => {
    try {

    } catch (err) {
        res.status(400).send("Error:" + err.message);
    }
});

export default profileRouter;