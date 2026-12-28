
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const request = require("supertest");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const app = require("../src/app");
const User = require("../src/models/User");
const Institution = require("../src/models/Institution");
const generateToken = require("../src/utils/generateToken");
const ROLES = require("../src/constants/roles");

const runId = crypto.randomUUID().toUpperCase();
const prefix = `API-TEST-${runId}`;

const userIds = [];
const users = {};

let institutionId;

const validData = (overrides = {}) => ({
    institutionCode: `${prefix}-${crypto.randomUUID()}`,
    name: "Test Engineering University",
    institutionType: "UNIVERSITY",
    email: "admin@example.com",
    phone: "9876543210",
    address: {
        city: "Mathura",
        district: "Mathura",
        state: "Uttar Pradesh",
        pinCode: "281406"
    },
    ...overrides
});

const cookieFor = (user) => {
    return `accessToken=${generateToken(user._id)}`;
};

const createRequest = (data, user = users.admin) => {
    const req = request(app)
        .post("/api/institutions");

    if (user) {
        req.set("Cookie", cookieFor(user));
    }

    return req.send(data);
};

const createUser = async (
    key,
    role,
    isActive = true,
    institutionId = null
) => {
    const user = await User.create({
        name: `Test ${key}`,
        email: `${key}-${runId}@example.com`.toLowerCase(),
        password: crypto.randomBytes(24).toString("hex"),
        role,
        isActive,
        institutionId
    });

    userIds.push(user._id);
    users[key] = user;

    return user;
};

before(async () => {
    await connectTestDB();

    assert.equal(process.env.NODE_ENV, "test");

    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    await User.init();
    await Institution.init();

    await createUser("admin", ROLES.AICTE_ADMIN);

    await createUser("student", ROLES.STUDENT);

    await createUser("verifier", ROLES.VERIFIER);

    await createUser(
        "inactive",
        ROLES.AICTE_ADMIN,
        false
    );

    const assignedInstitution = await Institution.create({
        ...validData({
            institutionCode: `${prefix}-ASSIGNED`
        }),
        createdBy: users.admin._id
    });

    await createUser(
        "institutionAdmin",
        ROLES.INSTITUTION_ADMIN,
        true,
        assignedInstitution._id
    );
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test"
        ) {
            await Institution.deleteMany({
                institutionCode: {
                    $regex: `^${prefix}-`
                }
            });

            if (userIds.length > 0) {
                await User.deleteMany({
                    _id: { $in: userIds }
                });
            }
        }
    } finally {
        await disconnectTestDB();
    }
});

test("01 - AICTE Admin can create institution", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-MAIN`
        })
    );

    assert.equal(response.status, 201);
    assert.equal(response.body.success, true);
    assert.ok(response.body.data._id);

    institutionId = response.body.data._id;
});

test("02 - Institution is persisted in database", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.ok(institution);

    assert.equal(
        institution.institutionCode,
        `${prefix}-MAIN`
    );
});

test("03 - Creator identity matches authenticated admin", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(
        institution.createdBy.toString(),
        users.admin._id.toString()
    );
});

test("04 - Institution code and email normalization", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `  ${prefix.toLowerCase()}-normalized  `,
            email: "  ADMIN@EXAMPLE.COM  "
        })
    );

    assert.equal(response.status, 201);

    assert.equal(
        response.body.data.institutionCode,
        `${prefix}-NORMALIZED`
    );

    assert.equal(
        response.body.data.email,
        "admin@example.com"
    );
});

test("05 - Default institution values", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(institution.approvalStatus, "PENDING");
    assert.equal(institution.isActive, true);
    assert.equal(institution.address.country, "India");

    assert.ok(institution.createdAt instanceof Date);
    assert.ok(institution.updatedAt instanceof Date);
});

test("06 - Duplicate institution code rejected", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-MAIN`
        })
    );

    assert.equal(response.status, 409);
    assert.equal(response.body.success, false);
});

test("07 - Case-insensitive duplicate rejected", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `  ${prefix.toLowerCase()}-main  `
        })
    );

    assert.equal(response.status, 409);
});

test("08 - Concurrent duplicate requests", async () => {
    const data = validData({
        institutionCode: `${prefix}-CONCURRENT`
    });

    const responses = await Promise.all([
        createRequest(data),
        createRequest(data)
    ]);

    const statuses = responses
        .map(response => response.status)
        .sort((a, b) => a - b);

    assert.deepEqual(statuses, [201, 409]);

    const count = await Institution.countDocuments({
        institutionCode: `${prefix}-CONCURRENT`
    });

    assert.equal(count, 1);
});

const expectRejected = async (
    label,
    overrides,
    expectedField
) => {
    const code = `${prefix}-REJECTED-${label}`;

    const response = await createRequest(
        validData({
            institutionCode: code,
            ...overrides
        })
    );

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);

    if (expectedField) {
        assert.ok(
            response.body.errors.some(
                error => error.field === expectedField
            )
        );
    }

    const count = await Institution.countDocuments({
        institutionCode: code
    });

    assert.equal(count, 0);

    return response;
};

test("09 - Invalid email rejected", async () => {
    await expectRejected(
        "EMAIL",
        { email: "invalid-email" },
        "email"
    );
});

test("10 - Missing institution name rejected", async () => {
    await expectRejected(
        "NAME",
        { name: undefined },
        "name"
    );
});

test("11 - Invalid institution type rejected", async () => {
    await expectRejected(
        "TYPE",
        { institutionType: "INVALID" },
        "institutionType"
    );
});

test("12 - Invalid PIN code rejected", async () => {
    await expectRejected(
        "PIN",
        {
            address: {
                ...validData().address,
                pinCode: "123"
            }
        },
        "address.pinCode"
    );
});

test("13 - Missing address rejected", async () => {
    await expectRejected(
        "ADDRESS",
        { address: undefined },
        "address"
    );
});

test("14 - Invalid approval status rejected", async () => {
    await expectRejected(
        "APPROVAL",
        { approvalStatus: "INVALID" },
        "approvalStatus"
    );
});

test("15 - Creator ID injection rejected", async () => {
    const response = await expectRejected(
        "CREATOR",
        {
            createdBy: users.student._id.toString()
        }
    );

    assert.ok(
        response.body.errors.some(
            error => error.message.includes("createdBy")
        )
    );
});

test("16 - Active status injection rejected", async () => {
    const response = await expectRejected(
        "ACTIVE",
        { isActive: false }
    );

    assert.ok(
        response.body.errors.some(
            error => error.message.includes("isActive")
        )
    );
});

test("17 - Approved intake injection rejected", async () => {
    const response = await expectRejected(
        "INTAKE",
        { approvedIntake: 500 }
    );

    assert.ok(
        response.body.errors.some(
            error => error.message.includes("approvedIntake")
        )
    );
});

test("18 - Student access denied", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-REJECTED-STUDENT`
        }),
        users.student
    );

    assert.equal(response.status, 403);
});

test("19 - Institution Admin access denied", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-REJECTED-INSTITUTION`
        }),
        users.institutionAdmin
    );

    assert.equal(response.status, 403);
});

test("20 - Verifier access denied", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-REJECTED-VERIFIER`
        }),
        users.verifier
    );

    assert.equal(response.status, 403);
});

test("21 - Unauthenticated access denied", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-REJECTED-UNAUTH`
        }),
        null
    );

    assert.equal(response.status, 401);
});

test("22 - Invalid JWT rejected", async () => {
    const response = await request(app)
        .post("/api/institutions")
        .set("Cookie", "accessToken=invalid-token")
        .send(
            validData({
                institutionCode: `${prefix}-REJECTED-JWT`
            })
        );

    assert.equal(response.status, 401);
});

test("23 - Inactive AICTE Admin denied", async () => {
    const response = await createRequest(
        validData({
            institutionCode: `${prefix}-REJECTED-INACTIVE`
        }),
        users.inactive
    );

    assert.equal(response.status, 403);
});

test("24 - Rejected requests created no institutions", async () => {
    const count = await Institution.countDocuments({
        institutionCode: {
            $regex: `^${prefix}-REJECTED-`
        }
    });

    assert.equal(count, 0);
});
