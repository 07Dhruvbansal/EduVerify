const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");

const password = crypto.randomBytes(24).toString("hex");

const email = `model-${crypto.randomUUID()}@example.com`;

let userId;

before(async () => {
    await connectTestDB();

    assert.equal(process.env.NODE_ENV, "test");

    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    await User.init();

    const user = await User.create({
        name: "Test Student",
        email,
        password
    });

    userId = user._id;
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test" &&
            userId
        ) {
            await User.deleteOne({ _id: userId });
        }
    } finally {
        await disconnectTestDB();
    }
});

test("User creation", async () => {
    const user = await User.findById(userId);

    assert.ok(user);
    assert.equal(user.name, "Test Student");
    assert.equal(user.email, email);
});

test("Password hashing", async () => {
    const user = await User.findById(userId)
        .select("+password");

    assert.ok(user.password);
    assert.notEqual(user.password, password);
    assert.match(user.password, /^\$2[aby]\$/);
});

test("Correct password verification", async () => {
    const user = await User.findById(userId)
        .select("+password");

    assert.equal(
        await user.comparePassword(password),
        true
    );
});

test("Incorrect password rejection", async () => {
    const user = await User.findById(userId)
        .select("+password");

    assert.equal(
        await user.comparePassword("WrongPassword123"),
        false
    );
});

test("Password hidden by default", async () => {
    const user = await User.findById(userId);

    assert.equal(user.password, undefined);
});

test("Default student role", async () => {
    const user = await User.findById(userId);

    assert.equal(user.role, ROLES.STUDENT);
});

test("Default active account status", async () => {
    const user = await User.findById(userId);

    assert.equal(user.isActive, true);
});

test("Default institution assignment", async () => {
    const user = await User.findById(userId);

    assert.equal(user.institutionId, null);
});

test("Default last login value", async () => {
    const user = await User.findById(userId);

    assert.equal(user.lastLogin, null);
});

test("Automatic timestamps", async () => {
    const user = await User.findById(userId);

    assert.ok(user.createdAt instanceof Date);
    assert.ok(user.updatedAt instanceof Date);
});