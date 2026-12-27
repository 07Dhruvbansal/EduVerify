const mongoose = require("mongoose");
const assert = require("node:assert/strict");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const run = async () => {
    try {
        await connectTestDB();

        assert.equal(
            mongoose.connection.name,
            "eduverify_test"
        );

        console.log("PASS: Correct test database selected");

        const testDB = mongoose.connection.db;
        const collection = testDB.collection("isolation_checks");

        const result = await collection.insertOne({
            purpose: "Database isolation test",
            createdAt: new Date()
        });

        try {
            const document = await collection.findOne({
                _id: result.insertedId
            });

            assert.ok(document);

            console.log("PASS: Test database write access");
            console.log("PASS: Test database read access");

        } finally {
            const cleanup = await collection.deleteOne({
                _id: result.insertedId
            });

            assert.equal(cleanup.deletedCount, 1);
        }

        console.log("PASS: Test document cleanup");

        const devDB = mongoose.connection
            .getClient()
            .db("eduverify");

        await assert.rejects(
            () => devDB.collection("users").findOne(
                {},
                { projection: { _id: 1 } }
            ),
            (error) => {
                const standardDenied =
                    error.name === "MongoServerError" &&
                    error.code === 13;

                const atlasDenied =
                    error.name === "MongoServerError" &&
                    error.code === 8000 &&
                    error.codeName === "AtlasError" &&
                    /not allowed to do action \[find\] on \[eduverify\.users\]/i
                        .test(error.message);

                return standardDenied || atlasDenied;
            }
        );

        console.log("PASS: Development database access denied");

        console.log("ALL ISOLATION CHECKS PASSED");

    } catch (error) {
        console.error("FAIL:", error.name);
        console.error("Error code:", error.code);
        process.exitCode = 1;

    } finally {
        await disconnectTestDB();
    }
};

run();