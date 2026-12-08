import jwt from 'jsonwebtoken';
import 'dotenv/config';
import { User } from '../models/user.js';


export const userAuth = async (req, res, next) => {
    try {
        console.log("hi");
        console.log(req.cookies);
        const { token } = req.cookies;

        if (!token) {
            throw new Error("token invalid");
        }

        const decodedToken = await jwt.verify(token, process.env.JWT_TOKEN);

        const user = await User.findById(decodedToken);
        if (!user) {
            throw new Error("user not found");
        }
        req.user = user;
        next();
    }
    catch (err) {
        res.status(400).send("Error:" + err.message);
    }

}