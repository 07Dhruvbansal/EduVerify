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
const Institution = require("../src/models/Institution");
const generateToken = require("../src/utils/generateToken");
const ROLES = require("../src/constants/roles");

const runId = randomUUID();
const institutionCode = `UPDATE-TEST-${runId}`.toUpperCase();

const users = {};
let institutionId;

const validAddress = {
    city: "Agra",
    district: "Agra",
    state: "Uttar Pradesh",
    pinCode: "282001",
    country: "India"
};

async function createUser(role, isActive = true, assignedInstitution = null) {
    return User.create({
        name: `Test ${role}`,
        email: `${randomUUID()}@example.com`,
        password: "TestPassword123!",
        role,
        isActive,
        institutionId: assignedInstitution
    });
}

function patchRequest(path, body, user = users.admin) {
    const req = request(app)
        .patch(`/api/institutions/${path}`)
        .send(body);

    if (user) {
        req.set(
            "Cookie",
            `accessToken=${generateToken(user._id)}`
        );
    }

    return req;
}

async function assertRejected(path, body, status, user = users.admin) {
    const previous = await Institution.findById(institutionId).lean();

    const response = await patchRequest(path, body, user);

    assert.equal(response.status, status);
    assert.equal(response.body.success, false);

    const current = await Institution.findById(institutionId).lean();

    assert.deepEqual(current, previous);

    return response;
}

before(async () => {
    await connectTestDB();

    assert.equal(mongoose.connection.name, "eduverify_test");

    await User.init();
    await Institution.init();

    users.admin = await createUser(ROLES.AICTE_ADMIN);

    const institution = await Institution.create({
        institutionCode,
        name: "Test Engineering University",
        institutionType: "UNIVERSITY",
        email: "university@example.com",
        phone: "+911234567890",
        address: {
            city: "Mathura",
            district: "Mathura",
            state: "Uttar Pradesh",
            pinCode: "281406",
            country: "India"
        },
        approvalStatus: "APPROVED",
        isActive: true,
        createdBy: users.admin._id
    });

    institutionId = institution._id.toString();

    users.student = await createUser(ROLES.STUDENT);
    users.verifier = await createUser(ROLES.VERIFIER);

    users.institutionAdmin = await createUser(
        ROLES.INSTITUTION_ADMIN,
        true,
        institution._id
    );

    users.inactiveAdmin = await createUser(
        ROLES.AICTE_ADMIN,
        false
    );
});

after(async () => {
    try {
        if (mongoose.connection.readyState === 1) {
            assert.equal(
                mongoose.connection.name,
                "eduverify_test"
            );

            await Institution.deleteMany({ institutionCode });

            await User.deleteMany({
                _id: {
                    $in: Object.values(users).map(user => user._id)
                }
            });
        }
    } finally {
        await disconnectTestDB();
    }
});

describe("Institution Details Update", () => {
    test("1. Updates institution name", async () => {
        const response = await patchRequest(institutionId, {
            name: "Updated Engineering University"
        });

        assert.equal(response.status, 200);
        assert.equal(response.body.success, true);

        const institution = await Institution.findById(institutionId);

        assert.equal(
            institution.name,
            "Updated Engineering University"
        );
    });

    test("2. Normalizes updated email", async () => {
        const response = await patchRequest(institutionId, {
            email: "  UPDATED@EXAMPLE.COM  "
        });

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.email, "updated@example.com");
    });

    test("3. Updates phone number", async () => {
        const response = await patchRequest(institutionId, {
            phone: "+919876543210"
        });

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.phone, "+919876543210");
    });

    test("4. Updates complete address", async () => {
        const response = await patchRequest(institutionId, {
            address: validAddress
        });

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.deepEqual(
            institution.address.toObject(),
            validAddress
        );
    });

    test("5. Updates institution type", async () => {
        const response = await patchRequest(institutionId, {
            institutionType: "COLLEGE"
        });

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.institutionType, "COLLEGE");
    });

    test("6. Updates multiple fields together", async () => {
        const response = await patchRequest(institutionId, {
            name: "Final Test University",
            email: "final@example.com",
            institutionType: "UNIVERSITY"
        });

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.name, "Final Test University");
        assert.equal(institution.email, "final@example.com");
        assert.equal(institution.institutionType, "UNIVERSITY");
    });
});

describe("Institution Status Management", () => {
    test("7. Deactivates institution", async () => {
        const response = await patchRequest(
            `${institutionId}/status`,
            { isActive: false }
        );

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.isActive, false);
    });

    test("8. Reactivates institution", async () => {
        const response = await patchRequest(
            `${institutionId}/status`,
            { isActive: true }
        );

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.isActive, true);
    });

    test("9. Updates approval status independently", async () => {
        const response = await patchRequest(
            `${institutionId}/status`,
            { approvalStatus: "WITHDRAWN" }
        );

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.approvalStatus, "WITHDRAWN");
        assert.equal(institution.isActive, true);
    });

    test("10. Updates approval and active status together", async () => {
        const response = await patchRequest(
            `${institutionId}/status`,
            {
                approvalStatus: "APPROVED",
                isActive: false
            }
        );

        assert.equal(response.status, 200);

        const institution = await Institution.findById(institutionId);

        assert.equal(institution.approvalStatus, "APPROVED");
        assert.equal(institution.isActive, false);
    });
});

describe("Input Validation", () => {
    const cases = [
        ["11. Rejects empty details body", "", {}],

        ["12. Rejects invalid email", "", {
            email: "invalid-email"
        }],

        ["13. Rejects invalid phone", "", {
            phone: "12345"
        }],

        ["14. Rejects invalid institution type", "", {
            institutionType: "SCHOOL"
        }],

        ["15. Rejects invalid PIN code", "", {
            address: {
                ...validAddress,
                pinCode: "123"
            }
        }],

        ["16. Rejects invalid approval status", "/status", {
            approvalStatus: "INVALID"
        }],

        ["17. Rejects non-boolean active status", "/status", {
            isActive: "true"
        }],

        ["18. Rejects empty status body", "/status", {}],

        ["19. Rejects incomplete address", "", {
            address: {
                city: "Delhi"
            }
        }],

        ["20. Rejects null name", "", {
            name: null
        }],

        ["21. Rejects mixed valid and invalid fields", "", {
            name: "Unauthorized Partial Update",
            email: "invalid-email"
        }]
    ];

    for (const [name, suffix, body] of cases) {
        test(name, async () => {
            await assertRejected(
                `${institutionId}${suffix}`,
                body,
                400
            );
        });
    }
});

describe("Restricted Field Protection", () => {
    const cases = [
        ["22. Rejects institutionCode modification", "", {
            institutionCode: "HACKED-001"
        }],

        ["23. Rejects createdBy modification", "", {
            createdBy: "000000000000000000000000"
        }],

        ["24. Rejects approvalStatus through details API", "", {
            approvalStatus: "REJECTED"
        }],

        ["25. Rejects isActive through details API", "", {
            isActive: true
        }],

        ["26. Rejects name modification through status API", "/status", {
            name: "Unauthorized Name"
        }],

        ["27. Rejects _id modification", "", {
            _id: "000000000000000000000000"
        }],

        ["28. Rejects createdAt modification", "", {
            createdAt: "2020-01-01"
        }],

        ["29. Rejects updatedAt modification", "", {
            updatedAt: "2020-01-01"
        }],

        ["30. Rejects approvedIntake modification", "", {
            approvedIntake: 9999
        }]
    ];

    for (const [name, suffix, body] of cases) {
        test(name, async () => {
            await assertRejected(
                `${institutionId}${suffix}`,
                body,
                400
            );
        });
    }
});

describe("Institution ID Validation", () => {
    test("31. Rejects invalid ID for details update", async () => {
        const response = await assertRejected(
            "123",
            { name: "Invalid ID Test" },
            400
        );

        assert.equal(
            response.body.message,
            "Invalid institution ID"
        );
    });

    test("32. Rejects nonexistent ID for details update", async () => {
        const missingId = new mongoose.Types.ObjectId().toString();

        const response = await assertRejected(
            missingId,
            { name: "Missing Institution" },
            404
        );

        assert.equal(response.body.message, "Institution not found");
        assert.equal(await Institution.findById(missingId), null);
    });

    test("33. Rejects invalid ID for status update", async () => {
        await assertRejected(
            "123/status",
            { isActive: true },
            400
        );
    });

    test("34. Rejects nonexistent ID for status update", async () => {
        const missingId = new mongoose.Types.ObjectId().toString();

        await assertRejected(
            `${missingId}/status`,
            { isActive: true },
            404
        );

        assert.equal(await Institution.findById(missingId), null);
    });
});

describe("Authentication and RBAC", () => {
    const roleCases = [
        ["35. Student cannot update details", "student", "", {
            name: "Student Update"
        }],

        ["36. Student cannot update status", "student", "/status", {
            isActive: true
        }],

        ["37. Institution Admin cannot update details", "institutionAdmin", "", {
            name: "Institution Admin Update"
        }],

        ["38. Institution Admin cannot update status", "institutionAdmin", "/status", {
            isActive: true
        }],

        ["39. Verifier cannot update details", "verifier", "", {
            name: "Verifier Update"
        }],

        ["40. Verifier cannot update status", "verifier", "/status", {
            isActive: true
        }]
    ];

    for (const [name, userKey, suffix, body] of roleCases) {
        test(name, async () => {
            const response = await assertRejected(
                `${institutionId}${suffix}`,
                body,
                403,
                users[userKey]
            );

            assert.equal(
                response.body.message,
                "Access denied. Insufficient permissions."
            );
        });
    }

    test("41. Unauthenticated user cannot update details", async () => {
        await assertRejected(
            institutionId,
            { name: "Unauthenticated Update" },
            401,
            null
        );
    });

    test("42. Unauthenticated user cannot update status", async () => {
        await assertRejected(
            `${institutionId}/status`,
            { isActive: true },
            401,
            null
        );
    });

    test("43. Rejects invalid JWT for details update", async () => {
        const previous = await Institution.findById(institutionId).lean();

        const response = await request(app)
            .patch(`/api/institutions/${institutionId}`)
            .set("Cookie", "accessToken=invalid-token")
            .send({ name: "Invalid Token Update" });

        assert.equal(response.status, 401);

        const current = await Institution.findById(institutionId).lean();

        assert.deepEqual(current, previous);
    });

    test("44. Rejects invalid JWT for status update", async () => {
        const previous = await Institution.findById(institutionId).lean();

        const response = await request(app)
            .patch(`/api/institutions/${institutionId}/status`)
            .set("Cookie", "accessToken=invalid-token")
            .send({ isActive: true });

        assert.equal(response.status, 401);

        const current = await Institution.findById(institutionId).lean();

        assert.deepEqual(current, previous);
    });

    test("45. Inactive AICTE Admin cannot update details", async () => {
        await assertRejected(
            institutionId,
            { name: "Inactive Admin Update" },
            403,
            users.inactiveAdmin
        );
    });

    test("46. Inactive AICTE Admin cannot update status", async () => {
        await assertRejected(
            `${institutionId}/status`,
            { isActive: true },
            403,
            users.inactiveAdmin
        );
    });
});

describe("Database Integrity", () => {
    test("47. Preserves immutable institution fields", async () => {
        const previous = await Institution.findById(institutionId).lean();

        const response = await patchRequest(institutionId, {
            name: "Integrity Verified University"
        });

        assert.equal(response.status, 200);

        const current = await Institution.findById(institutionId).lean();

        assert.deepEqual(current._id, previous._id);
        assert.equal(current.institutionCode, previous.institutionCode);
        assert.deepEqual(current.createdBy, previous.createdBy);
        assert.deepEqual(current.createdAt, previous.createdAt);
        assert.equal(current.approvalStatus, previous.approvalStatus);
        assert.equal(current.isActive, previous.isActive);
    });

    test("48. Updates updatedAt timestamp", async () => {
        const previous = await Institution.findById(institutionId).lean();

        await new Promise(resolve => setTimeout(resolve, 20));

        const response = await patchRequest(institutionId, {
            name: "Timestamp Verified University"
        });

        assert.equal(response.status, 200);

        const current = await Institution.findById(institutionId).lean();

        assert.ok(
            current.updatedAt.getTime() >
            previous.updatedAt.getTime()
        );
    });

    test("49. Persists final institution state", async () => {
        const institution = await Institution.findById(institutionId);

        assert.equal(institution.name, "Timestamp Verified University");
        assert.equal(institution.institutionCode, institutionCode);
        assert.equal(institution.email, "final@example.com");
        assert.equal(institution.institutionType, "UNIVERSITY");
        assert.equal(institution.phone, "+919876543210");
        assert.equal(institution.approvalStatus, "APPROVED");
        assert.equal(institution.isActive, false);

        assert.deepEqual(
            institution.address.toObject(),
            validAddress
        );
    });

    test("50. Maintains exactly one fixture institution", async () => {
        const count = await Institution.countDocuments({
            institutionCode
        });

        assert.equal(count, 1);
    });
});