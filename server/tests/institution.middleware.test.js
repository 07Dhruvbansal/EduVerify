const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const request = require("supertest");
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

const {
    restrictToInstitution
} = require("../src/middleware/institution.middleware");

const app = express();

app.use(express.json());
app.use(cookieParser());

app.get(
    "/institution/:institutionId",
    protect,
    restrictToInstitution,
    (req, res) => {
        const requestedId = req.params.institutionId;

        if (!mongoose.isObjectIdOrHexString(requestedId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution ID"
            });
        }

        if (!req.institutionId.equals(requestedId)) {
            return res.status(403).json({
                success: false,
                message: "Cross-institution access denied"
            });
        }

        return res.status(200).json({
            success: true,
            institutionId: req.institutionId.toString()
        });
    }
);

const institutionA = new mongoose.Types.ObjectId();
const institutionB = new mongoose.Types.ObjectId();

const users = {};
const createdUserIds = [];

const createTestUser = async (
    role,
    institutionId = null
) => {
    const user = await User.create({
        name: "Institution Isolation Test",
        email: `tenant-${crypto.randomUUID()}@example.com`,
        password: crypto.randomBytes(24).toString("hex"),
        role,
        institutionId,
        isActive: true
    });

    createdUserIds.push(user._id);

    return {
        id: user._id,
        token: generateToken(user._id)
    };
};

const sendRequest = (institutionId, token) => {
    return request(app)
        .get(`/institution/${institutionId}`)
        .set("Cookie", `accessToken=${token}`);
};

before(async () => {
    await connectTestDB();

    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    users.adminA = await createTestUser(
        ROLES.INSTITUTION_ADMIN,
        institutionA
    );

    users.adminB = await createTestUser(
        ROLES.INSTITUTION_ADMIN,
        institutionB
    );

    users.student = await createTestUser(
        ROLES.STUDENT
    );

    users.verifier = await createTestUser(
        ROLES.VERIFIER
    );

    users.aicte = await createTestUser(
        ROLES.AICTE_ADMIN
    );

    users.unassigned = await createTestUser(
        ROLES.INSTITUTION_ADMIN,
        institutionA
    );

    await User.updateOne(
        { _id: users.unassigned.id },
        { $set: { institutionId: null } }
    );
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

test("Admin A accessing Institution A", async () => {
    const response = await sendRequest(
        institutionA,
        users.adminA.token
    );

    assert.equal(response.status, 200);
    assert.equal(
        response.body.institutionId,
        institutionA.toString()
    );
});

test("Admin B accessing Institution B", async () => {
    const response = await sendRequest(
        institutionB,
        users.adminB.token
    );

    assert.equal(response.status, 200);
    assert.equal(
        response.body.institutionId,
        institutionB.toString()
    );
});

test("Admin A accessing Institution B", async () => {
    const response = await sendRequest(
        institutionB,
        users.adminA.token
    );

    assert.equal(response.status, 403);
    assert.equal(
        response.body.message,
        "Cross-institution access denied"
    );
});

test("Admin B accessing Institution A", async () => {
    const response = await sendRequest(
        institutionA,
        users.adminB.token
    );

    assert.equal(response.status, 403);
    assert.equal(
        response.body.message,
        "Cross-institution access denied"
    );
});

test("Invalid institution ID rejection", async () => {
    const response = await sendRequest(
        "invalid-id",
        users.adminA.token
    );

    assert.equal(response.status, 400);
});

test("Missing institution assignment", async () => {
    const response = await sendRequest(
        institutionA,
        users.unassigned.token
    );

    assert.equal(response.status, 403);
    assert.equal(
        response.body.message,
        "Institution assignment required"
    );
});

test("Query parameter manipulation rejection", async () => {
    const response = await request(app)
        .get(`/institution/${institutionB}`)
        .query({
            institutionId: institutionA.toString()
        })
        .set(
            "Cookie",
            `accessToken=${users.adminA.token}`
        );

    assert.equal(response.status, 403);
});

test("Header manipulation rejection", async () => {
    const response = await request(app)
        .get(`/institution/${institutionB}`)
        .set("x-institution-id", institutionB.toString())
        .set(
            "Cookie",
            `accessToken=${users.adminA.token}`
        );

    assert.equal(response.status, 403);
});

test("Student access rejection", async () => {
    const response = await sendRequest(
        institutionA,
        users.student.token
    );

    assert.equal(response.status, 403);
    assert.equal(response.body.message, "Access denied");
});

test("Verifier access rejection", async () => {
    const response = await sendRequest(
        institutionA,
        users.verifier.token
    );

    assert.equal(response.status, 403);
    assert.equal(response.body.message, "Access denied");
});

test("AICTE admin accessing institution-only route", async () => {
    const response = await sendRequest(
        institutionA,
        users.aicte.token
    );

    assert.equal(response.status, 403);
    assert.equal(response.body.message, "Access denied");
});

test("Unauthenticated access rejection", async () => {
    const response = await request(app)
        .get(`/institution/${institutionA}`);

    assert.equal(response.status, 401);
});

test("Latest institution assignment enforcement", async () => {
    try {
        await User.updateOne(
            { _id: users.adminA.id },
            { $set: { institutionId: institutionB } }
        );

        const oldInstitution = await sendRequest(
            institutionA,
            users.adminA.token
        );

        const newInstitution = await sendRequest(
            institutionB,
            users.adminA.token
        );

        assert.equal(oldInstitution.status, 403);
        assert.equal(newInstitution.status, 200);
    } finally {
        await User.updateOne(
            { _id: users.adminA.id },
            { $set: { institutionId: institutionA } }
        );
    }
});

test("Institution scope ignores client query override", async () => {
    const response = await request(app)
        .get(`/institution/${institutionA}`)
        .query({
            institutionId: institutionB.toString()
        })
        .set(
            "Cookie",
            `accessToken=${users.adminA.token}`
        );

    assert.equal(response.status, 200);

    assert.equal(
        response.body.institutionId,
        institutionA.toString()
    );
});