require("dotenv").config();

const jwt = require("jsonwebtoken");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const generateToken = require("../src/utils/generateToken");

const testJWT = () => {
    try {
        const userId = new mongoose.Types.ObjectId().toString();

        const token = generateToken(userId);

        assert.ok(typeof token === "string");
        assert.equal(token.split(".").length, 3);
        console.log("Token generation: PASSED");

        const decoded = jwt.verify(
            token,
            process.env.JWT_SECRET,
            { algorithms: ["HS256"] }
        );

        assert.equal(decoded.sub, userId);
        console.log("Token verification: PASSED");

        assert.ok(decoded.exp > decoded.iat);
        console.log("Token expiration configured: PASSED");

        assert.throws(() => {
            jwt.verify(token, "incorrect-secret", {
                algorithms: ["HS256"]
            });
        }, jwt.JsonWebTokenError);

        console.log("Wrong secret rejection: PASSED");

        const parts = token.split(".");
        parts[1] = Buffer.from(
            JSON.stringify({ sub: "fake-user" })
        ).toString("base64url");

        const tamperedToken = parts.join(".");

        assert.throws(() => {
            jwt.verify(tamperedToken, process.env.JWT_SECRET, {
                algorithms: ["HS256"]
            });
        }, jwt.JsonWebTokenError);

        console.log("Tampered token rejection: PASSED");

        const expiredToken = jwt.sign(
            { sub: userId },
            process.env.JWT_SECRET,
            {
                expiresIn: -1,
                algorithm: "HS256"
            }
        );

        assert.throws(() => {
            jwt.verify(expiredToken, process.env.JWT_SECRET, {
                algorithms: ["HS256"]
            });
        }, jwt.TokenExpiredError);

        console.log("Expired token rejection: PASSED");

        console.log("\nAll JWT tests passed successfully");

    } catch (error) {
        console.error("JWT test failed:", error.name);
        process.exitCode = 1;
    }
};

testJWT();