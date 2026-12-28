const mongoose = require("mongoose");
const dotenv = require("dotenv");
const path = require("path");

const result = dotenv.config({
    path: path.resolve(__dirname, "../../.env.test"),
    override: true
});

if (result.error) {
    throw new Error("Unable to load .env.test");
}

const connectTestDB = async () => {
    if (process.env.NODE_ENV !== "test") {
        throw new Error("Test environment required");
    }

    const uri = process.env.MONGODB_URI;

    if (!uri) {
        throw new Error("Test database URI is missing");
    }

    const databaseName = new URL(uri).pathname.slice(1);

    if (databaseName !== "eduverify_test") {
        throw new Error("Unsafe database connection blocked");
    }

    await mongoose.connect(uri, {
        dbName: "eduverify_test",
        serverSelectionTimeoutMS: 10000
    });

    if (mongoose.connection.name !== "eduverify_test") {
        await mongoose.disconnect();
        throw new Error("Incorrect database connected");
    }

    console.log("Test database connected successfully");
};

const disconnectTestDB = async () => {
    await mongoose.disconnect();
};

module.exports = {
    connectTestDB,
    disconnectTestDB
};