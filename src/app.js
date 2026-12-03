import express from 'express';

const app = express();

app.use((req, res) => {
res.send("Hello from the server");
});

app.listen(3000, () => {
    console.log("server is successfully listening on port 3000");
});
