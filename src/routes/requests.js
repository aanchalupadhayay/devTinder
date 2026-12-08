import express from 'express';
import { userAuth } from '../middlewares/auth.js';

const requestRouter = express.Router();

requestRouter.post("/sendingConnectionRequest", userAuth, async (req, res) => {
    try {

    } catch (err) {
        res.status(400).send("Error:" + err.message);
    }
})

export default requestRouter;