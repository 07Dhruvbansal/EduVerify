const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const run = async () => {
    try {
        await connectTestDB();
        console.log("PASS: Test database connection");
    } catch (error) {
    console.error("FAIL:", error.name);
    console.error("Error code:", error.code);
    console.error("Code name:", error.codeName);
    console.error(
        "Authentication failure:",
        /authentication failed|bad auth/i.test(error.message)
    );
    process.exitCode = 1;
    } finally {
        await disconnectTestDB();
    }
};

run();