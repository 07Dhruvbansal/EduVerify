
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
const prefix = `READ-TEST-${runId}`;

const users = {};
const institutions = {};
const userIds = [];

const createUser = async (
    key,
    role,
    institutionId = null,
    isActive = true
) => {
    const user = await User.create({
        name: `Test ${key}`,
        email: `${key}-${runId}@example.com`.toLowerCase(),
        password: crypto.randomBytes(24).toString("hex"),
        role,
        institutionId,
        isActive
    });

    users[key] = user;
    userIds.push(user._id);

    return user;
};

const createInstitution = async (
    key,
    institutionType,
    approvalStatus,
    state,
    isActive = true
) => {
    const institution = await Institution.create({
        institutionCode: `${prefix}-${key}`,
        name: `${prefix} ${key} Institution`,
        institutionType,
        email: `${key}-${runId}@example.com`.toLowerCase(),
        approvalStatus,
        isActive,
        address: {
            city: "Test City",
            district: "Test District",
            state,
            pinCode: "281406",
            country: "India"
        },
        createdBy: users.admin._id
    });

    institutions[key] = institution;

    return institution;
};

const getRequest = (
    path = "",
    user = users.admin
) => {
    const req = request(app)
        .get(`/api/institutions${path}`);

    if (user) {
        req.set(
            "Cookie",
            `accessToken=${generateToken(user._id)}`
        );
    }

    return req;
};

const listRequest = (query = {}) => {
    return getRequest().query({
        search: prefix,
        ...query
    });
};

const assertCodes = (response, expectedKeys) => {
    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);

    const actualCodes = response.body.data
        .map(item => item.institutionCode)
        .sort();

    const expectedCodes = expectedKeys
        .map(key => `${prefix}-${key}`)
        .sort();

    assert.deepEqual(actualCodes, expectedCodes);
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
        null,
        false
    );

    await createInstitution(
        "UNIVERSITY",
        "UNIVERSITY",
        "APPROVED",
        "Uttar Pradesh"
    );

    await createInstitution(
        "COLLEGE",
        "COLLEGE",
        "PENDING",
        "Uttar Pradesh"
    );

    await createInstitution(
        "STANDALONE",
        "STANDALONE",
        "APPROVED",
        "Rajasthan",
        false
    );

    await createUser(
        "institutionAdmin",
        ROLES.INSTITUTION_ADMIN,
        institutions.UNIVERSITY._id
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

test("01 - Admin can access institution list", async () => {
    const response = await getRequest();

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.ok(Array.isArray(response.body.data));
    assert.ok(response.body.pagination);
});

test("02 - Default pagination values", async () => {
    const response = await listRequest();

    assertCodes(response, [
        "UNIVERSITY",
        "COLLEGE",
        "STANDALONE"
    ]);

    assert.deepEqual(response.body.pagination, {
        page: 1,
        limit: 20,
        total: 3,
        totalPages: 1
    });
});

test("03 - Pagination page one", async () => {
    const response = await listRequest({
        page: "1",
        limit: "2"
    });

    assert.equal(response.status, 200);
    assert.equal(response.body.data.length, 2);

    assert.deepEqual(response.body.pagination, {
        page: 1,
        limit: 2,
        total: 3,
        totalPages: 2
    });
});

test("04 - Pagination page two has no overlap", async () => {
    const firstPage = await listRequest({
        page: "1",
        limit: "2"
    });

    const secondPage = await listRequest({
        page: "2",
        limit: "2"
    });

    assert.equal(firstPage.status, 200);
    assert.equal(secondPage.status, 200);
    assert.equal(secondPage.body.data.length, 1);

    const firstIds = firstPage.body.data
        .map(item => item._id);

    const secondId = secondPage.body.data[0]._id;

    assert.ok(!firstIds.includes(secondId));

    const allIds = [
        ...firstIds,
        secondId
    ].sort();

    const expectedIds = Object.values(institutions)
        .map(item => item._id.toString())
        .sort();

    assert.deepEqual(allIds, expectedIds);
});

test("05 - Page beyond available records", async () => {
    const response = await listRequest({
        page: "3",
        limit: "2"
    });

    assert.equal(response.status, 200);
    assert.deepEqual(response.body.data, []);
    assert.equal(response.body.pagination.total, 3);
    assert.equal(response.body.pagination.totalPages, 2);
});

test("06 - Search by institution name", async () => {
    const response = await listRequest({
        search: `${prefix} UNIVERSITY`
    });

    assertCodes(response, ["UNIVERSITY"]);
});

test("07 - Search by institution code", async () => {
    const response = await listRequest({
        search: `${prefix}-COLLEGE`
    });

    assertCodes(response, ["COLLEGE"]);
});

test("08 - Case insensitive search", async () => {
    const response = await listRequest({
        search: `${prefix}-UNIVERSITY`.toLowerCase()
    });

    assertCodes(response, ["UNIVERSITY"]);
});

test("09 - No matching institution", async () => {
    const response = await listRequest({
        search: `${prefix}-NONEXISTENT`
    });

    assertCodes(response, []);

    assert.equal(response.body.pagination.total, 0);
    assert.equal(response.body.pagination.totalPages, 0);
});

test("10 - Filter by institution type", async () => {
    const response = await listRequest({
        institutionType: "COLLEGE"
    });

    assertCodes(response, ["COLLEGE"]);
});

test("11 - Filter by approved status", async () => {
    const response = await listRequest({
        approvalStatus: "APPROVED"
    });

    assertCodes(response, [
        "UNIVERSITY",
        "STANDALONE"
    ]);
});

test("12 - Filter by pending status", async () => {
    const response = await listRequest({
        approvalStatus: "PENDING"
    });

    assertCodes(response, ["COLLEGE"]);
});

test("13 - Filter by state", async () => {
    const response = await listRequest({
        state: "Rajasthan"
    });

    assertCodes(response, ["STANDALONE"]);
});

test("14 - Filter active institutions", async () => {
    const response = await listRequest({
        isActive: "true"
    });

    assertCodes(response, [
        "UNIVERSITY",
        "COLLEGE"
    ]);
});

test("15 - Filter inactive institutions", async () => {
    const response = await listRequest({
        isActive: "false"
    });

    assertCodes(response, ["STANDALONE"]);
});

test("16 - Combined filters", async () => {
    const response = await listRequest({
        institutionType: "UNIVERSITY",
        approvalStatus: "APPROVED",
        state: "Uttar Pradesh",
        isActive: "true"
    });

    assertCodes(response, ["UNIVERSITY"]);
});

const expectInvalidQuery = async (query) => {
    const response = await listRequest(query);

    assert.equal(response.status, 400);
    assert.equal(response.body.success, false);

    assert.equal(
        response.body.message,
        "Invalid query parameters"
    );
};

test("17 - Zero page rejected", async () => {
    await expectInvalidQuery({ page: "0" });
});

test("18 - Negative page rejected", async () => {
    await expectInvalidQuery({ page: "-1" });
});

test("19 - Non-numeric page rejected", async () => {
    await expectInvalidQuery({ page: "abc" });
});

test("20 - Limit above maximum rejected", async () => {
    await expectInvalidQuery({ limit: "101" });
});

test("21 - Invalid institution type rejected", async () => {
    await expectInvalidQuery({
        institutionType: "SCHOOL"
    });
});

test("22 - Invalid approval status rejected", async () => {
    await expectInvalidQuery({
        approvalStatus: "INVALID"
    });
});

test("23 - Invalid active status rejected", async () => {
    await expectInvalidQuery({
        isActive: "yes"
    });
});

test("24 - Unknown query parameter rejected", async () => {
    await expectInvalidQuery({
        role: "AICTE_ADMIN"
    });
});

test("25 - Regex injection treated as literal search", async () => {
    const response = await listRequest({
        search: `${prefix}.*`
    });

    assertCodes(response, []);
    assert.equal(response.body.pagination.total, 0);
});

test("26 - Retrieve existing institution", async () => {
    const id = institutions.UNIVERSITY._id.toString();

    const response = await getRequest(`/${id}`);

    assert.equal(response.status, 200);
    assert.equal(response.body.success, true);
    assert.equal(response.body.data._id, id);

    assert.equal(
        response.body.data.institutionCode,
        `${prefix}-UNIVERSITY`
    );
});

test("27 - Invalid institution ID rejected", async () => {
    const response = await getRequest("/123");

    assert.equal(response.status, 400);

    assert.equal(
        response.body.message,
        "Invalid institution ID"
    );
});

test("28 - Nonexistent institution returns 404", async () => {
    const missingId = new mongoose.Types.ObjectId();

    const response = await getRequest(`/${missingId}`);

    assert.equal(response.status, 404);

    assert.equal(
        response.body.message,
        "Institution not found"
    );
});

test("29 - Student cannot list institutions", async () => {
    const response = await getRequest(
        "",
        users.student
    );

    assert.equal(response.status, 403);
});

test("30 - Institution Admin cannot list all institutions", async () => {
    const response = await getRequest(
        "",
        users.institutionAdmin
    );

    assert.equal(response.status, 403);
});

test("31 - Verifier cannot list institutions", async () => {
    const response = await getRequest(
        "",
        users.verifier
    );

    assert.equal(response.status, 403);
});

test("32 - Student cannot retrieve institution", async () => {
    const response = await getRequest(
        `/${institutions.UNIVERSITY._id}`,
        users.student
    );

    assert.equal(response.status, 403);
});

test("33 - Institution Admin cannot use AICTE retrieval route", async () => {
    const response = await getRequest(
        `/${institutions.UNIVERSITY._id}`,
        users.institutionAdmin
    );

    assert.equal(response.status, 403);
});

test("34 - Verifier cannot retrieve institution", async () => {
    const response = await getRequest(
        `/${institutions.UNIVERSITY._id}`,
        users.verifier
    );

    assert.equal(response.status, 403);
});

test("35 - Unauthenticated list access denied", async () => {
    const response = await getRequest("", null);

    assert.equal(response.status, 401);
});

test("36 - Unauthenticated retrieval denied", async () => {
    const response = await getRequest(
        `/${institutions.UNIVERSITY._id}`,
        null
    );

    assert.equal(response.status, 401);
});

test("37 - Invalid JWT rejected", async () => {
    const response = await request(app)
        .get("/api/institutions")
        .set("Cookie", "accessToken=invalid-token");

    assert.equal(response.status, 401);
});

test("38 - Inactive AICTE Admin access denied", async () => {
    const response = await getRequest(
        "",
        users.inactive
    );

    assert.equal(response.status, 403);
});
