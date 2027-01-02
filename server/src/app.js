const express = require("express");
const cors = require("cors");
const authRoutes = require("./routes/auth.routes");
const cookieParser = require("cookie-parser");
const institutionRoutes = require("./routes/institution.routes");
const institutionAdminRoutes = require("./routes/institutionAdmin.routes");

const app = express();

app.use(cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true
}));

app.use(express.json());
app.use(cookieParser());

app.get("/api/health", (req, res) => {
    res.status(200).json({
        success: true,
        message: "EduVerify API is running",
        timestamp: new Date().toISOString()
    });
});

if (
    process.env.NODE_ENV === "development" ||
    process.env.NODE_ENV === "test"
) {
    app.use("/api/auth", authRoutes);
    app.use("/api/institutions", institutionRoutes);
    app.use("/api/institution-admins", institutionAdminRoutes);
}


module.exports = app;