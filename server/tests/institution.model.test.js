
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const Institution = require("../src/models/Institution");
const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");

const {
    INSTITUTION_TYPES,
    APPROVAL_STATUS
} = require("../src/constants/institution.constants");

const runId = crypto.randomUUID();

const institutionIds = [];

let adminId;
let institutionId;

const validInstitution = (overrides = {}) => ({
    institutionCode: `TEST-${crypto.randomUUID()}`,
    name: "Test Engineering College",
    institutionType: INSTITUTION_TYPES.COLLEGE,
    email: "college@example.com",
    phone: "9876543210",
    address: {
        city: "Mathura",
        district: "Mathura",
        state: "Uttar Pradesh",
        pinCode: "281406"
    },
    createdBy: adminId,
    ...overrides
});

const createInstitution = async (overrides = {}) => {
    const institution = await Institution.create(
        validInstitution(overrides)
    );

    institutionIds.push(institution._id);

    return institution;
};

const expectValidationError = async (overrides, field) => {
    const institution = new Institution(
        validInstitution(overrides)
    );

    await assert.rejects(
        institution.validate(),
        error => {
            return error.name === "ValidationError" &&
                Boolean(error.errors[field]);
        }
    );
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

    const admin = await User.create({
        name: "Test AICTE Admin",
        email: `institution-admin-${runId}@example.com`,
        password: crypto.randomBytes(24).toString("hex"),
        role: ROLES.AICTE_ADMIN
    });

    adminId = admin._id;

    const institution = await createInstitution({
        institutionCode: `test-${runId}`,
        name: "  Test Engineering College  ",
        email: "  COLLEGE@EXAMPLE.COM  "
    });

    institutionId = institution._id;
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test"
        ) {
            if (institutionIds.length > 0) {
                await Institution.deleteMany({
                    _id: { $in: institutionIds }
                });
            }

            if (adminId) {
                await User.deleteOne({
                    _id: adminId
                });
            }
        }
    } finally {
        await disconnectTestDB();
    }
});

test("Valid institution creation", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.ok(institution);

    assert.equal(
        institution.institutionType,
        INSTITUTION_TYPES.COLLEGE
    );
});

test("Institution code normalization", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(
        institution.institutionCode,
        `TEST-${runId.toUpperCase()}`
    );
});

test("Email normalization", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(
        institution.email,
        "college@example.com"
    );
});

test("Institution name trimming", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(
        institution.name,
        "Test Engineering College"
    );
});

test("Duplicate institution code rejection", async () => {
    await assert.rejects(
        createInstitution({
            institutionCode: `test-${runId}`
        }),
        error => {
            return error.code === 11000 &&
                error.keyPattern?.institutionCode === 1;
        }
    );
});

test("Missing institution code rejection", async () => {
    await expectValidationError(
        { institutionCode: undefined },
        "institutionCode"
    );
});

test("Missing institution name rejection", async () => {
    await expectValidationError(
        { name: undefined },
        "name"
    );
});

test("Invalid institution type rejection", async () => {
    await expectValidationError(
        { institutionType: "INVALID_TYPE" },
        "institutionType"
    );
});

test("Invalid email rejection", async () => {
    await expectValidationError(
        { email: "invalid-email" },
        "email"
    );
});

test("Invalid phone number rejection", async () => {
    await expectValidationError(
        { phone: "123" },
        "phone"
    );
});

test("Invalid PIN code rejection", async () => {
    await expectValidationError(
        {
            address: {
                ...validInstitution().address,
                pinCode: "123"
            }
        },
        "address.pinCode"
    );
});

test("Missing address rejection", async () => {
    await expectValidationError(
        { address: undefined },
        "address"
    );
});

test("Invalid approval status rejection", async () => {
    await expectValidationError(
        { approvalStatus: "INVALID_STATUS" },
        "approvalStatus"
    );
});

test("Default approval status", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(
        institution.approvalStatus,
        APPROVAL_STATUS.PENDING
    );
});

test("Default active status", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(institution.isActive, true);
});

test("Missing creator reference rejection", async () => {
    await expectValidationError(
        { createdBy: undefined },
        "createdBy"
    );
});

test("Automatic timestamps", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.ok(institution.createdAt instanceof Date);
    assert.ok(institution.updatedAt instanceof Date);
});

test("Creator reference population", async () => {
    const institution = await Institution.findById(
        institutionId
    ).populate("createdBy", "_id name role");

    assert.ok(institution.createdBy);

    assert.equal(
        institution.createdBy._id.toString(),
        adminId.toString()
    );

    assert.equal(
        institution.createdBy.role,
        ROLES.AICTE_ADMIN
    );
});

test("Default country", async () => {
    const institution = await Institution.findById(
        institutionId
    );

    assert.equal(institution.address.country, "India");
});

test("Missing required address field rejection", async () => {
    await expectValidationError(
        {
            address: {
                ...validInstitution().address,
                state: undefined
            }
        },
        "address.state"
    );
});
