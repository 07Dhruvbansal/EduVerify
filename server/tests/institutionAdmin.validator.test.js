const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    institutionParamsSchema,
    assignAdminSchema,
    adminParamsSchema,
    reassignAdminSchema,
    revokeAdminParamsSchema
} = require("../src/validators/institutionAdmin.validator");

const validInstitutionId = "507f1f77bcf86cd799439011";
const validUserId = "507f1f77bcf86cd799439012";

const suites = [
    {
        name: "Institution Params",
        schema: institutionParamsSchema,
        valid: { id: validInstitutionId },
        invalid: [
            {},
            { id: "invalid-id" },
            { id: 123456 },
            { id: null },
            { id: "" },
            { id: "507f1f77bcf86cd79943901" },
            { id: "507f1f77bcf86cd79943901g" },
            { id: validInstitutionId, extra: true }
        ]
    },
    {
        name: "Assign Admin",
        schema: assignAdminSchema,
        valid: { userId: validUserId },
        invalid: [
            {},
            { userId: "invalid-id" },
            { userId: 123456 },
            { userId: null },
            { userId: "" },
            { userId: validUserId, role: "AICTE_ADMIN" },
            { userId: validUserId, isActive: true },
            { userId: validUserId, adminEligibility: true },
            { userId: validUserId, institutionId: validInstitutionId }
        ]
    },
    {
        name: "Admin Params",
        schema: adminParamsSchema,
        valid: { userId: validUserId },
        invalid: [
            {},
            { userId: "invalid-id" },
            { userId: 123456 },
            { userId: null },
            { userId: "" },
            { userId: validUserId, extra: true }
        ]
    },
    {
        name: "Reassign Admin",
        schema: reassignAdminSchema,
        valid: { institutionId: validInstitutionId },
        invalid: [
            {},
            { institutionId: "invalid-id" },
            { institutionId: 123456 },
            { institutionId: null },
            { institutionId: "" },
            { institutionId: validInstitutionId, role: "AICTE_ADMIN" },
            { institutionId: validInstitutionId, userId: validUserId },
            { institutionId: validInstitutionId, adminEligibility: true }
        ]
    },
    {
        name: "Revoke Admin Params",
        schema: revokeAdminParamsSchema,
        valid: {
            id: validInstitutionId,
            userId: validUserId
        },
        invalid: [
            {},
            { id: validInstitutionId },
            { userId: validUserId },
            { id: "invalid-id", userId: validUserId },
            { id: validInstitutionId, userId: "invalid-id" },
            { id: null, userId: validUserId },
            { id: validInstitutionId, userId: 123456 },
            {
                id: validInstitutionId,
                userId: validUserId,
                role: "STUDENT"
            }
        ]
    }
];

for (const suite of suites) {
    test(`${suite.name}: accepts valid input`, () => {
        const result = suite.schema.safeParse(suite.valid);

        assert.equal(result.success, true);
        assert.deepEqual(result.data, suite.valid);
    });

    suite.invalid.forEach((input, index) => {
        test(`${suite.name}: rejects invalid input ${index + 1}`, () => {
            const result = suite.schema.safeParse(input);

            assert.equal(
                result.success,
                false,
                `Unexpectedly accepted: ${JSON.stringify(input)}`
            );
        });
    });
}

test("ObjectId validation accepts uppercase hexadecimal", () => {
    const result = assignAdminSchema.safeParse({
        userId: validUserId.toUpperCase()
    });

    assert.equal(result.success, true);
});

test("ObjectId validation rejects surrounding whitespace", () => {
    const result = assignAdminSchema.safeParse({
        userId: ` ${validUserId} `
    });

    assert.equal(result.success, false);
});

test("Assignment schema rejects array input", () => {
    const result = assignAdminSchema.safeParse([
        { userId: validUserId }
    ]);

    assert.equal(result.success, false);
});

test("Assignment schema rejects null input", () => {
    const result = assignAdminSchema.safeParse(null);

    assert.equal(result.success, false);
});