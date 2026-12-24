const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { register } = require("../controllers/auth.controller");

const router = express.Router();

const registrationLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: {
        success: false,
        message: "Too many registration attempts. Try again later."
    }
});

router.post("/register", registrationLimiter, register);

module.exports = router;