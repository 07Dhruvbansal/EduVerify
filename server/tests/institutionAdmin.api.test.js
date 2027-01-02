
const { test, before, after, beforeEach } = require("node:test");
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
const ROLES = require("../src/constants/roles");
const generateToken = require("../src/utils/generateToken");
const jwt = require("jsonwebtoken");

const runId = randomUUID();
const users = {};
const institutions = {};
const userIds = [];
const institutionIds = [];

const missingId = new mongoose.Types.ObjectId().toString();

async function createUser(key, role, options = {}) {
    const user = new User({
        name: `Test ${key}`,
        email: `${runId}.${key}@example.com`,
        password: "TestPassword123!",
        role,
        isActive: true,
        ...options
    });

    userIds.push(user._id);
    await user.save();
    users[key] = user;

    return user;
}

async function createInstitution(key, options = {}) {
    const institution = new Institution({
        institutionCode: `TEST-${runId}-${key}`,
        name: `Test Institution ${key}`,
        institutionType: "COLLEGE",
        email: `${runId}.${key}@example.com`,
        address: {
            city: "Test City",
            district: "Test District",
            state: "Uttar Pradesh",
            pinCode: "202001",
            country: "India"
        },
        approvalStatus: "APPROVED",
        isActive: true,
        createdBy: users.admin._id,
        ...options
    });

    institutionIds.push(institution._id);
    await institution.save();
    institutions[key] = institution;

    return institution;
}

function authenticated(req, user = users.admin) {
    const token = generateToken(user._id);

    return req.set("Cookie", `accessToken=${token}`);
}

function assign(institution, user, actor = users.admin) {
    return authenticated(
        request(app).post(
            `/api/institutions/${institution._id}/admins`
        ),
        actor
    ).send({
        userId: user._id.toString()
    });
}

function list(institution, actor = users.admin) {
    return authenticated(
        request(app).get(
            `/api/institutions/${institution._id}/admins`
        ),
        actor
    );
}

function reassign(user, institution, actor = users.admin) {
    return authenticated(
        request(app).patch(
            `/api/institution-admins/${user._id}/reassign`
        ),
        actor
    ).send({
        institutionId: institution._id.toString()
    });
}

function revoke(institution, user, actor = users.admin) {
    return authenticated(
        request(app).delete(
            `/api/institutions/${institution._id}/admins/${user._id}`
        ),
        actor
    );
}

async function getUser(user) {
    return User.findById(user._id)
        .select("+adminEligibility")
        .lean();
}

async function assertRejected(user, execute, status) {
    const previous = await getUser(user);
    const response = await execute();

    assert.equal(response.status, status);
    assert.equal(response.body.success, false);

    const current = await getUser(user);

    assert.deepEqual(current, previous);

    return response;
}

before(async () => {
    await connectTestDB();

    assert.equal(mongoose.connection.name, "eduverify_test");

    await User.init();
    await Institution.init();

    await createUser("admin", ROLES.AICTE_ADMIN);

    await createInstitution("A");
    await createInstitution("B");

    await createInstitution("pending", {
        approvalStatus: "PENDING"
    });

    await createInstitution("inactive", {
        isActive: false
    });

    await createUser("candidateA", ROLES.STUDENT, {
        adminEligibility: true
    });

    await createUser("candidateB", ROLES.STUDENT, {
        adminEligibility: true
    });

    await createUser("student", ROLES.STUDENT);

    await createUser("verifier", ROLES.VERIFIER);

    await createUser("inactive", ROLES.STUDENT, {
        isActive: false,
        adminEligibility: true
    });

    await createUser("institutionAdmin", ROLES.INSTITUTION_ADMIN, {
        institutionId: institutions.A._id,
        adminEligibility: true
    });
});

beforeEach(async () => {
    assert.equal(mongoose.connection.name, "eduverify_test");

    await User.updateMany(
        {
            _id: {
                $in: [
                    users.candidateA._id,
                    users.candidateB._id
                ]
            }
        },
        {
            $set: {
                role: ROLES.STUDENT,
                institutionId: null,
                isActive: true,
                adminEligibility: true
            }
        }
    );

    await User.updateOne(
        { _id: users.institutionAdmin._id },
        {
            $set: {
                role: ROLES.INSTITUTION_ADMIN,
                institutionId: institutions.A._id,
                isActive: true,
                adminEligibility: true
            }
        }
    );
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test"
        ) {
            await User.deleteMany({
                _id: { $in: userIds }
            });

            await Institution.deleteMany({
                _id: { $in: institutionIds }
            });
        }
    } finally {
        await disconnectTestDB();
    }
});

test("Assignment: eligible candidate becomes institution admin", async () => {
    const response = await assign(
        institutions.A,
        users.candidateA
    );

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const user = await getUser(users.candidateA);

    assert.equal(user.role, ROLES.INSTITUTION_ADMIN);

    assert.equal(
        user.institutionId.toString(),
        institutions.A._id.toString()
    );

    assert.equal(user.isActive, true);
    assert.equal(user.adminEligibility, true);

    assert.equal("password" in response.body.data, false);
    assert.equal("adminEligibility" in response.body.data, false);
});

test("Assignment: rejects duplicate assignment", async () => {
    const first = await assign(institutions.A, users.candidateA);
    assert.equal(first.status, 200);

    await assertRejected(
        users.candidateA,
        () => assign(institutions.A, users.candidateA),
        409
    );
});

test("Assignment: rejects cross-institution duplicate", async () => {
    const first = await assign(institutions.A, users.candidateA);
    assert.equal(first.status, 200);

    await assertRejected(
        users.candidateA,
        () => assign(institutions.B, users.candidateA),
        409
    );
});

test("Assignment: rejects ineligible student", async () => {
    await assertRejected(
        users.student,
        () => assign(institutions.A, users.student),
        409
    );
});

test("Assignment: rejects inactive candidate", async () => {
    await assertRejected(
        users.inactive,
        () => assign(institutions.A, users.inactive),
        409
    );
});

for (const key of ["pending", "inactive"]) {
    test(`Assignment: rejects ${key} institution`, async () => {
        await assertRejected(
            users.candidateA,
            () => assign(institutions[key], users.candidateA),
            409
        );
    });
}

test("Assignment: rejects AICTE admin self-assignment", async () => {
    await assertRejected(
        users.admin,
        () => assign(institutions.A, users.admin),
        409
    );
});

test("Assignment: nonexistent user returns 404", async () => {
    const response = await assign(
        institutions.A,
        { _id: missingId }
    );

    assert.equal(response.status, 404);
    assert.equal(response.body.message, "User not found");
});

test("Assignment: nonexistent institution returns 404", async () => {
    await assertRejected(
        users.candidateA,
        () => assign({ _id: missingId }, users.candidateA),
        404
    );
});

test("Assignment: rejects unauthorized role injection", async () => {
    await assertRejected(
        users.candidateA,
        () => authenticated(
            request(app).post(
                `/api/institutions/${institutions.A._id}/admins`
            )
        ).send({
            userId: users.candidateA._id.toString(),
            role: ROLES.AICTE_ADMIN
        }),
        400
    );
});

test("Assignment: concurrent requests allow only one assignment", async () => {
    const responses = await Promise.all([
        assign(institutions.A, users.candidateA),
        assign(institutions.B, users.candidateA)
    ]);

    const statuses = responses
        .map(response => response.status)
        .sort((a, b) => a - b);

    assert.deepEqual(statuses, [200, 409]);

    const winner = responses.find(
        response => response.status === 200
    );

    const user = await getUser(users.candidateA);

    assert.equal(user.role, ROLES.INSTITUTION_ADMIN);

    assert.equal(
        user.institutionId.toString(),
        winner.body.data.institutionId
    );
});

test("List: returns correct assigned administrator", async () => {
    const response = await list(institutions.A);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.totalAdmins, 1);
    assert.equal(response.body.data.activeAdmins, 1);
    assert.equal(response.body.data.inactiveAdmins, 0);

    const admin = response.body.data.admins[0];

    assert.equal(admin._id, users.institutionAdmin._id.toString());
    assert.equal("password" in admin, false);
    assert.equal("adminEligibility" in admin, false);
});

test("List: returns empty administrator list", async () => {
    const response = await list(institutions.B);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.totalAdmins, 0);
    assert.equal(response.body.data.activeAdmins, 0);
    assert.equal(response.body.data.inactiveAdmins, 0);
    assert.deepEqual(response.body.data.admins, []);
});

test("List: returns multiple administrators", async () => {
    const assigned = await assign(institutions.A, users.candidateA);
    assert.equal(assigned.status, 200);

    const response = await list(institutions.A);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.totalAdmins, 2);
    assert.equal(response.body.data.activeAdmins, 2);

    const actualIds = response.body.data.admins
        .map(admin => admin._id)
        .sort();

    const expectedIds = [
        users.candidateA._id.toString(),
        users.institutionAdmin._id.toString()
    ].sort();

    assert.deepEqual(actualIds, expectedIds);
});

test("List: correctly counts inactive administrators", async () => {
    await User.updateOne(
        { _id: users.institutionAdmin._id },
        { $set: { isActive: false } }
    );

    const response = await list(institutions.A);

    assert.equal(response.status, 200);
    assert.equal(response.body.data.totalAdmins, 1);
    assert.equal(response.body.data.activeAdmins, 0);
    assert.equal(response.body.data.inactiveAdmins, 1);
});

test("List: nonexistent institution returns 404", async () => {
    const response = await list({ _id: missingId });

    assert.equal(response.status, 404);
});

test("Reassignment: successfully transfers administrator", async () => {
    const response = await reassign(
        users.institutionAdmin,
        institutions.B
    );

    assert.equal(response.status, 200);

    const user = await getUser(users.institutionAdmin);

    assert.equal(user.role, ROLES.INSTITUTION_ADMIN);
    assert.equal(user.isActive, true);
    assert.equal(user.adminEligibility, true);

    assert.equal(
        user.institutionId.toString(),
        institutions.B._id.toString()
    );

    const oldInstitution = await list(institutions.A);
    const newInstitution = await list(institutions.B);

    assert.equal(oldInstitution.status, 200);
    assert.equal(newInstitution.status, 200);
    assert.equal(oldInstitution.body.data.totalAdmins, 0);
    assert.equal(newInstitution.body.data.totalAdmins, 1);
});

test("Reassignment: rejects same institution", async () => {
    await assertRejected(
        users.institutionAdmin,
        () => reassign(users.institutionAdmin, institutions.A),
        409
    );
});

for (const key of ["pending", "inactive"]) {
    test(`Reassignment: rejects ${key} destination`, async () => {
        await assertRejected(
            users.institutionAdmin,
            () => reassign(users.institutionAdmin, institutions[key]),
            409
        );
    });
}

test("Reassignment: rejects normal student", async () => {
    await assertRejected(
        users.student,
        () => reassign(users.student, institutions.B),
        409
    );
});

test("Reassignment: rejects inactive administrator", async () => {
    await User.updateOne(
        { _id: users.institutionAdmin._id },
        { $set: { isActive: false } }
    );

    await assertRejected(
        users.institutionAdmin,
        () => reassign(users.institutionAdmin, institutions.B),
        409
    );
});

test("Reassignment: rejects administrator without eligibility", async () => {
    await User.updateOne(
        { _id: users.institutionAdmin._id },
        { $set: { adminEligibility: false } }
    );

    await assertRejected(
        users.institutionAdmin,
        () => reassign(users.institutionAdmin, institutions.B),
        409
    );
});

test("Reassignment: nonexistent user returns 404", async () => {
    const response = await reassign(
        { _id: missingId },
        institutions.B
    );

    assert.equal(response.status, 404);
});

test("Reassignment: nonexistent destination returns 404", async () => {
    await assertRejected(
        users.institutionAdmin,
        () => reassign(users.institutionAdmin, { _id: missingId }),
        404
    );
});

test("Revocation: removes assignment without deleting user", async () => {
    const response = await revoke(
        institutions.A,
        users.institutionAdmin
    );

    assert.equal(response.status, 200);

    const user = await getUser(users.institutionAdmin);

    assert.ok(user);
    assert.equal(user.role, ROLES.STUDENT);
    assert.equal(user.institutionId, null);
    assert.equal(user.isActive, false);
    assert.equal(user.adminEligibility, false);

    const result = await list(institutions.A);

    assert.equal(result.status, 200);
    assert.equal(result.body.data.totalAdmins, 0);
});

test("Revocation: rejects repeated revocation", async () => {
    const first = await revoke(
        institutions.A,
        users.institutionAdmin
    );

    assert.equal(first.status, 200);

    await assertRejected(
        users.institutionAdmin,
        () => revoke(institutions.A, users.institutionAdmin),
        409
    );
});

test("Revocation: rejects wrong institution", async () => {
    await assertRejected(
        users.institutionAdmin,
        () => revoke(institutions.B, users.institutionAdmin),
        409
    );
});

test("Revocation: rejects normal student", async () => {
    await assertRejected(
        users.student,
        () => revoke(institutions.A, users.student),
        409
    );
});

test("Revocation: nonexistent user returns 404", async () => {
    const response = await revoke(
        institutions.A,
        { _id: missingId }
    );

    assert.equal(response.status, 404);
});

test("Revocation: nonexistent institution returns 404", async () => {
    await assertRejected(
        users.institutionAdmin,
        () => revoke({ _id: missingId }, users.institutionAdmin),
        404
    );
});

test("Revocation: existing JWT cannot access protected profile", async () => {
    const token = generateToken(users.institutionAdmin._id);

    const beforeResponse = await request(app)
        .get("/api/auth/me")
        .set("Cookie", `accessToken=${token}`);

    assert.equal(beforeResponse.status, 200);

    const revoked = await revoke(
        institutions.A,
        users.institutionAdmin
    );

    assert.equal(revoked.status, 200);

    const afterResponse = await request(app)
        .get("/api/auth/me")
        .set("Cookie", `accessToken=${token}`);

    assert.equal(afterResponse.status, 403);
});

const operations = [
    {
        name: "Assignment",
        target: () => users.candidateA,
        build: () => request(app)
            .post(`/api/institutions/${institutions.A._id}/admins`)
            .send({ userId: users.candidateA._id.toString() })
    },
    {
        name: "List",
        target: () => users.institutionAdmin,
        build: () => request(app)
            .get(`/api/institutions/${institutions.A._id}/admins`)
    },
    {
        name: "Reassignment",
        target: () => users.institutionAdmin,
        build: () => request(app)
            .patch(`/api/institution-admins/${users.institutionAdmin._id}/reassign`)
            .send({ institutionId: institutions.B._id.toString() })
    },
    {
        name: "Revocation",
        target: () => users.institutionAdmin,
        build: () => request(app)
            .delete(`/api/institutions/${institutions.A._id}/admins/${users.institutionAdmin._id}`)
    }
];

for (const operation of operations) {
    test(`${operation.name}: rejects unauthenticated request`, async () => {
        await assertRejected(
            operation.target(),
            () => operation.build(),
            401
        );
    });

    test(`${operation.name}: rejects invalid JWT`, async () => {
        await assertRejected(
            operation.target(),
            () => operation.build()
                .set("Cookie", "accessToken=invalid-token"),
            401
        );
    });

    test(`${operation.name}: rejects expired JWT`, async () => {
        const expiredToken = jwt.sign(
            { sub: users.admin._id.toString() },
            process.env.JWT_SECRET,
            {
                algorithm: "HS256",
                expiresIn: -60
            }
        );

        await assertRejected(
            operation.target(),
            () => operation.build()
                .set("Cookie", `accessToken=${expiredToken}`),
            401
        );
    });

    for (const role of ["student", "verifier", "institutionAdmin"]) {
        test(`${operation.name}: rejects ${role} access`, async () => {
            await assertRejected(
                operation.target(),
                () => authenticated(
                    operation.build(),
                    users[role]
                ),
                403
            );
        });
    }

    test(`${operation.name}: rejects inactive account`, async () => {
        await assertRejected(
            operation.target(),
            () => authenticated(
                operation.build(),
                users.inactive
            ),
            403
        );
    });
}