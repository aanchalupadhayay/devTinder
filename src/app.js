import express from 'express';
import 'dotenv/config';
import { connectDB } from './config/database.js';
import { User } from './models/user.js';

const app = express();
const port = process.env.PORT || 3000;

// app.use((req, res) => {
//     res.send("Hello from the server");
// });

app.use(express.json());

app.post("/signup", async (req, res) => {

    const user = new User(req.body);

    try{
        await user.save();
        res.send("user added successfully");
    }catch(err)
    {
        res.status(400).send("error saving the user");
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


