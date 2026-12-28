const {
    test,
    before,
    after
} = require("node:test");

const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const request = require("supertest");
const jwt = require("jsonwebtoken");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");
const generateToken = require("../src/utils/generateToken");

const {
    protect
} = require("../src/middleware/auth.middleware");

const app = express();

app.use(express.json());
app.use(cookieParser());

app.get("/protected", protect, (req, res) => {
    res.status(200).json({
        success: true,
        data: req.user
    });
});

let activeUser;
let inactiveUser;

const createdUserIds = [];

const createTestUser = async (isActive) => {
    const user = await User.create({
        name: "Authentication Test User",
        email: `auth-${crypto.randomUUID()}@example.com`,
        password: crypto.randomBytes(24).toString("hex"),
        role: ROLES.STUDENT,
        isActive
    });

    createdUserIds.push(user._id);

    return user;
};

const sendToken = (token) => {
    return request(app)
        .get("/protected")
        .set("Cookie", `accessToken=${token}`);
};

before(async () => {
    await connectTestDB();

    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    activeUser = await createTestUser(true);
    inactiveUser = await createTestUser(false);
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test" &&
            createdUserIds.length > 0
        ) {
            await User.deleteMany({
                _id: { $in: createdUserIds }
            });
        }
    } finally {
        await disconnectTestDB();
    }
});

test("Valid JWT and active user", async () => {
    const token = generateToken(activeUser._id);

    const response = await sendToken(token);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(
        response.body.data._id,
        activeUser._id.toString()
    );
});

test("Missing JWT cookie", async () => {
    const response = await request(app)
        .get("/protected");

    assert.equal(response.status, 401);
    assert.equal(
        response.body.message,
        "Authentication required"
    );
});

test("Invalid JWT rejection", async () => {
    const response = await sendToken("invalid-token");

    assert.equal(response.status, 401);
    assert.equal(
        response.body.message,
        "Invalid authentication token"
    );
});

test("Tampered JWT rejection", async () => {
    const parts = generateToken(activeUser._id).split(".");

    parts[1] = Buffer.from(
        JSON.stringify({ sub: "fake-user" })
    ).toString("base64url");

    const response = await sendToken(parts.join("."));

    assert.equal(response.status, 401);
});

test("Expired JWT rejection", async () => {
    const token = jwt.sign(
        { sub: activeUser._id.toString() },
        process.env.JWT_SECRET,
        {
            expiresIn: -1,
            algorithm: "HS256"
        }
    );

    const response = await sendToken(token);

    assert.equal(response.status, 401);
    assert.equal(
        response.body.message,
        "Session expired. Please login again."
    );
});

test("Invalid user ID rejection", async () => {
    const token = generateToken("invalid-user-id");

    const response = await sendToken(token);

    assert.equal(response.status, 401);
    assert.equal(
        response.body.message,
        "Invalid authentication token"
    );
});

test("Deleted user account rejection", async () => {
    const user = await createTestUser(true);

    const token = generateToken(user._id);

    await User.deleteOne({ _id: user._id });

    const response = await sendToken(token);

    assert.equal(response.status, 401);
    assert.equal(
        response.body.message,
        "User account not found"
    );
});

test("Inactive user account rejection", async () => {
    const token = generateToken(inactiveUser._id);

    const response = await sendToken(token);

    assert.equal(response.status, 403);
    assert.equal(
        response.body.message,
        "Account is inactive"
    );
});

test("Incorrect signing algorithm rejection", async () => {
    const token = jwt.sign(
        { sub: activeUser._id.toString() },
        process.env.JWT_SECRET,
        {
            expiresIn: "1h",
            algorithm: "HS384"
        }
    );

    const response = await sendToken(token);

    assert.equal(response.status, 401);
});

test("Latest user role retrieval", async () => {
    const token = generateToken(activeUser._id);

    try {
        await User.updateOne(
            { _id: activeUser._id },
            { $set: { role: ROLES.VERIFIER } }
        );

        const response = await sendToken(token);

        assert.equal(response.status, 200);
        assert.equal(
            response.body.data.role,
            ROLES.VERIFIER
        );
    } finally {
        await User.updateOne(
            { _id: activeUser._id },
            { $set: { role: ROLES.STUDENT } }
        );
    }
});

test("Sensitive information exclusion", async () => {
    const token = generateToken(activeUser._id);

    const response = await sendToken(token);

    assert.equal(response.status, 200);

    assert.equal(
        Object.hasOwn(response.body.data, "password"),
        false
    );

    assert.equal(
        Object.hasOwn(response.body.data, "lastLogin"),
        false
    );
});