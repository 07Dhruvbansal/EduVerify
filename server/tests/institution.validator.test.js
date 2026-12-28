
const { test } = require("node:test");
const assert = require("node:assert/strict");

const {
    createInstitutionSchema
} = require("../src/validators/institution.validator");

const {
    INSTITUTION_TYPES,
    APPROVAL_STATUS
} = require("../src/constants/institution.constants");

const validData = () => ({
    institutionCode: "TEST-001",
    name: "Test Engineering College",
    institutionType: INSTITUTION_TYPES.COLLEGE,
    email: "college@example.com",
    phone: "9876543210",
    address: {
        city: "Mathura",
        district: "Mathura",
        state: "Uttar Pradesh",
        pinCode: "281406"
    }
});

const expectInvalid = (data) => {
    const result = createInstitutionSchema.safeParse(data);
    assert.equal(result.success, false);
};

test("Accept valid institution data", () => {
    const result = createInstitutionSchema.safeParse(validData());
    assert.equal(result.success, true);
});

test("Normalize institution code", () => {
    const result = createInstitutionSchema.parse({
        ...validData(),
        institutionCode: "  test-001  "
    });

    assert.equal(result.institutionCode, "TEST-001");
});

test("Normalize email", () => {
    const result = createInstitutionSchema.parse({
        ...validData(),
        email: "  COLLEGE@EXAMPLE.COM  "
    });

    assert.equal(result.email, "college@example.com");
});

test("Trim institution name", () => {
    const result = createInstitutionSchema.parse({
        ...validData(),
        name: "  Test Engineering College  "
    });

    assert.equal(result.name, "Test Engineering College");
});

test("Default approval status is PENDING", () => {
    const result = createInstitutionSchema.parse(validData());

    assert.equal(
        result.approvalStatus,
        APPROVAL_STATUS.PENDING
    );
});

test("Default country is India", () => {
    const result = createInstitutionSchema.parse(validData());

    assert.equal(result.address.country, "India");
});

test("Accept missing optional phone", () => {
    const data = validData();
    delete data.phone;

    assert.equal(
        createInstitutionSchema.safeParse(data).success,
        true
    );
});

const invalidFields = [
    ["Missing institution code", "institutionCode", undefined],
    ["Empty institution code", "institutionCode", "   "],
    ["Excessively long institution code", "institutionCode", "A".repeat(101)],
    ["Missing institution name", "name", undefined],
    ["Short institution name", "name", "A"],
    ["Excessively long institution name", "name", "A".repeat(201)],
    ["Invalid institution type", "institutionType", "INVALID"],
    ["Missing email", "email", undefined],
    ["Invalid email", "email", "invalid-email"],
    ["Invalid phone", "phone", "123"],
    ["Missing address", "address", undefined],
    ["Invalid approval status", "approvalStatus", "INVALID"],
    ["Numeric institution code", "institutionCode", 12345]
];

for (const [description, field, value] of invalidFields) {
    test(`Reject ${description}`, () => {
        expectInvalid({
            ...validData(),
            [field]: value
        });
    });
}

const invalidAddressFields = [
    ["Missing city", "city", undefined],
    ["Empty district", "district", "   "],
    ["Missing state", "state", undefined],
    ["Invalid PIN code", "pinCode", "123"],
    ["Numeric PIN code", "pinCode", 281406],
    ["Invalid country", "country", "USA"],
    ["Unauthorized address field", "extraField", "test"]
];

for (const [description, field, value] of invalidAddressFields) {
    test(`Reject ${description}`, () => {
        const data = validData();

        expectInvalid({
            ...data,
            address: {
                ...data.address,
                [field]: value
            }
        });
    });
}

const restrictedFields = [
    "_id",
    "createdBy",
    "isActive",
    "createdAt",
    "updatedAt",
    "approvedIntake",
    "role"
];

for (const field of restrictedFields) {
    test(`Reject unauthorized field: ${field}`, () => {
        expectInvalid({
            ...validData(),
            [field]: "injected-value"
        });
    });
}
