require("dotenv").config();

const mongoose = require("mongoose");
const crypto = require("crypto");
const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");

const testUserModel = async () => {
    let userId;

    try {
        await mongoose.connect(process.env.MONGODB_URI);
        await User.init();

        console.log("MongoDB connected");

        const password = crypto.randomBytes(24).toString("hex");

        const user = await User.create({
            name: "Test Student",
            email: `test-${crypto.randomUUID()}@example.com`,
            password: password
        });

        userId = user._id;

        console.log("User created successfully");

        const storedUser = await User.findById(userId)
            .select("+password");

        console.log(
            "Password hashed:",
            storedUser.password !== password
        );

        console.log(
            "Correct password:",
            await storedUser.comparePassword(password)
        );

        console.log(
            "Wrong password:",
            await storedUser.comparePassword("WrongPassword123")
        );

        const normalUser = await User.findById(userId);

        console.log(
            "Password hidden:",
            normalUser.password === undefined
        );

        console.log(
            "Default role correct:",
            normalUser.role === ROLES.STUDENT
        );

        console.log(
            "Account active:",
            normalUser.isActive
        );

    } catch (error) {
        console.error("Test failed:", error.name);

        if (error.errors) {
            for (const field of Object.keys(error.errors)) {
                console.error(
                    "Field:", field,
                    "| Validation:", error.errors[field].kind
                );
            }
        }

        process.exitCode = 1;

    } finally {
        try {
            if (userId) {
                await User.deleteOne({ _id: userId });
                console.log("Test user deleted");
            }
        } finally {
            await mongoose.disconnect();
            console.log("Database disconnected");
        }
    }
};

testUserModel();