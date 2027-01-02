const { describe, test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const request = require("supertest");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const app = require("../src/app");
const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");

const runId = randomUUID();
const testEmails = [];

function generateEmail() {
    const email = `${runId}-${randomUUID()}@example.com`;
    testEmails.push(email);
    return email;
}

async function createTestUser(extraFields = {}) {
    return User.create({
        name: "Eligibility Test User",
        email: generateEmail(),
        password: "TestPassword123!",
        role: ROLES.STUDENT,
        isActive: true,
        ...extraFields
    });
}

before(async () => {
    await connectTestDB();

    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    await User.init();
});

after(async () => {
    try {
        if (mongoose.connection.readyState === 1) {
            assert.equal(
                mongoose.connection.name,
                "eduverify_test"
            );

            await User.deleteMany({
                email: {
                    $in: testEmails
                }
            });
        }
    } finally {
        await disconnectTestDB();
    }
});

describe("Admin Eligibility Security", () => {

    test("1. Admin eligibility defaults to false", async () => {
        const user = await createTestUser();

        const storedUser = await User.findById(user._id)
            .select("+adminEligibility");

        assert.equal(storedUser.adminEligibility, false);
    });

    test("2. Explicit eligibility persists in database", async () => {
        const user = await createTestUser({
            adminEligibility: true
        });

        const storedUser = await User.findById(user._id)
            .select("+adminEligibility");

        assert.equal(storedUser.adminEligibility, true);
    });

    test("3. Eligibility is hidden from normal queries", async () => {
        const user = await createTestUser({
            adminEligibility: true
        });

        const storedUser = await User.findById(user._id);

        assert.equal(
            storedUser.adminEligibility,
            undefined
        );
    });

    test("4. Eligibility can be explicitly selected", async () => {
        const user = await createTestUser({
            adminEligibility: true
        });

        const storedUser = await User.findById(user._id)
            .select("+adminEligibility");

        assert.equal(storedUser.adminEligibility, true);
        assert.equal(storedUser.password, undefined);
    });

    test("5. Legacy account without eligibility is ineligible", async () => {
        const user = await createTestUser();

        await User.collection.updateOne(
            { _id: user._id },
            {
                $unset: {
                    adminEligibility: ""
                }
            }
        );

        const storedUser = await User.findById(user._id)
            .select("+adminEligibility")
            .lean();

        assert.equal(
            storedUser.adminEligibility,
            undefined
        );

        assert.equal(
            storedUser.adminEligibility === true,
            false
        );
    });

    test("6. Public registration rejects eligibility injection", async () => {
        const email = generateEmail();

        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Unauthorized Eligibility User",
                email,
                password: "TestPassword123!",
                adminEligibility: true
            });

        assert.equal(response.status, 400);
        assert.equal(response.body.success, false);

        const user = await User.findOne({ email });

        assert.equal(user, null);
    });

    test("7. Public registration creates ineligible account", async () => {
        const email = generateEmail();

        const response = await request(app)
            .post("/api/auth/register")
            .send({
                name: "Normal Registration User",
                email,
                password: "TestPassword123!"
            });

        assert.equal(response.status, 201);
        assert.equal(response.body.success, true);

        const user = await User.findOne({ email })
            .select("+adminEligibility");

        assert.ok(user);
        assert.equal(user.adminEligibility, false);
        assert.equal(user.role, ROLES.STUDENT);
        assert.equal(user.isActive, false);
        assert.equal(user.institutionId, null);
    });

    test("8. Eligibility does not automatically grant admin role", async () => {
        const user = await createTestUser({
            adminEligibility: true
        });

        const storedUser = await User.findById(user._id)
            .select("+adminEligibility");

        assert.equal(storedUser.adminEligibility, true);
        assert.equal(storedUser.role, ROLES.STUDENT);
        assert.equal(storedUser.institutionId, null);
    });
});