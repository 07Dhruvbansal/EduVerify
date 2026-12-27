const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const request = require("supertest");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const jwt = require("jsonwebtoken");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const app = require("../src/app");
const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");

const agent = request.agent(app);

const student = {
    name: "Lifecycle Test Student",
    email: `lifecycle-${crypto.randomUUID()}@example.com`,
    password: crypto.randomBytes(24).toString("hex")
};

let userId;
let loginResponse;

before(async () => {
    await connectTestDB();

    assert.equal(process.env.NODE_ENV, "test");
    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    await User.init();
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test"
        ) {
            await User.deleteOne({
                email: student.email
            });
        }
    } finally {
        await disconnectTestDB();
    }
});

test("Valid student registration", async () => {
    const response = await agent
        .post("/api/auth/register")
        .send(student);

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data.role, ROLES.STUDENT);
    assert.equal(response.body.data.isActive, false);

    userId = response.body.data.id;

    assert.ok(mongoose.isValidObjectId(userId));
    assert.equal(
        Object.hasOwn(response.body.data, "password"),
        false
    );
});

test("Registered password is securely hashed", async () => {
    const user = await User.findById(userId)
        .select("+password");

    assert.ok(user);
    assert.notEqual(user.password, student.password);

    assert.equal(
        await user.comparePassword(student.password),
        true
    );
});

test("Duplicate registration rejection", async () => {
    const response = await agent
        .post("/api/auth/register")
        .send(student);

    assert.equal(response.status, 409);
    assert.equal(response.body.success, false);
});

test("Invalid registration rejection", async () => {
    const response = await agent
        .post("/api/auth/register")
        .send({
            ...student,
            email: "invalid-email"
        });

    assert.equal(response.status, 400);
});

test("Unauthorized role injection rejection", async () => {
    const response = await agent
        .post("/api/auth/register")
        .send({
            ...student,
            role: ROLES.AICTE_ADMIN
        });

    assert.equal(response.status, 400);
});

test("Inactive account login rejection", async () => {
    const response = await agent
        .post("/api/auth/login")
        .send({
            email: student.email,
            password: student.password
        });

    assert.equal(response.status, 403);
    assert.equal(response.headers["set-cookie"], undefined);
});

test("Successful login after account activation", async () => {
    const result = await User.updateOne(
        { _id: userId },
        { $set: { isActive: true } }
    );

    assert.equal(result.matchedCount, 1);

    loginResponse = await agent
        .post("/api/auth/login")
        .send({
            email: student.email,
            password: student.password
        });

    assert.equal(loginResponse.status, 200);
    assert.equal(loginResponse.body.success, true);
    assert.equal(loginResponse.body.data.id, userId);
});

test("Secure JWT cookie configuration", () => {
    const cookies = loginResponse.headers["set-cookie"];

    assert.ok(Array.isArray(cookies));

    const cookie = cookies.find(
        value => value.startsWith("accessToken=")
    );

    assert.ok(cookie);
    assert.match(cookie, /;\s*HttpOnly/i);
    assert.match(cookie, /;\s*SameSite=Strict/i);
    assert.match(cookie, /;\s*Path=\//i);
    assert.match(cookie, /;\s*Max-Age=3600/i);

    const token = cookie
        .split(";")[0]
        .slice("accessToken=".length);

    const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ["HS256"] }
    );

    assert.equal(decoded.sub, userId);
});

test("Sensitive login information exclusion", () => {
    assert.equal(
        Object.hasOwn(loginResponse.body.data, "password"),
        false
    );

    assert.equal(
        Object.hasOwn(loginResponse.body, "token"),
        false
    );

    assert.equal(
        Object.hasOwn(loginResponse.body.data, "token"),
        false
    );
});

test("Last login timestamp persistence", async () => {
    const user = await User.findById(userId);

    assert.ok(user.lastLogin instanceof Date);

    assert.equal(
        user.lastLogin.toISOString(),
        loginResponse.body.data.lastLogin
    );
});

test("Incorrect password rejection", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: student.email,
            password: "IncorrectPassword123!"
        });

    assert.equal(response.status, 401);
    assert.equal(response.headers["set-cookie"], undefined);
});

test("Unregistered email rejection", async () => {
    const response = await request(app)
        .post("/api/auth/login")
        .send({
            email: `unknown-${crypto.randomUUID()}@example.com`,
            password: student.password
        });

    assert.equal(response.status, 401);
});

test("Authenticated profile access", async () => {
    const response = await agent
        .get("/api/auth/me");

    assert.equal(response.status, 200);
    assert.equal(response.body.data.id, userId);
    assert.equal(response.body.data.role, ROLES.STUDENT);
    assert.equal(response.body.data.isActive, true);

    assert.equal(
        Object.hasOwn(response.body.data, "password"),
        false
    );
});

test("Unauthenticated profile rejection", async () => {
    const response = await request(app)
        .get("/api/auth/me");

    assert.equal(response.status, 401);
});

test("Successful logout", async () => {
    const response = await agent
        .post("/api/auth/logout");

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const cookie = response.headers["set-cookie"]
        .find(value => value.startsWith("accessToken="));

    assert.ok(cookie);
    assert.match(cookie, /^accessToken=;/);
    assert.match(cookie, /;\s*Expires=/i);
});

test("Profile access rejection after logout", async () => {
    const response = await agent
        .get("/api/auth/me");

    assert.equal(response.status, 401);
});

test("Repeated logout remains successful", async () => {
    const response = await agent
        .post("/api/auth/logout");

    assert.equal(response.status, 200);
});

test("Login again after logout", async () => {
    const response = await agent
        .post("/api/auth/login")
        .send({
            email: student.email,
            password: student.password
        });

    assert.equal(response.status, 200);

    const profile = await agent
        .get("/api/auth/me");

    assert.equal(profile.status, 200);
    assert.equal(profile.body.data.id, userId);
});