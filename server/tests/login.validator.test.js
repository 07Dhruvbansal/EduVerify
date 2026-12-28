const assert = require("node:assert/strict");
const { loginSchema } = require("../src/validators/auth.validator");

const validUser = {
    email: "student@example.com",
    password: "TestPassword123!"
};

const tests = [
    {
        name: "Valid login",
        data: validUser,
        expected: true
    },
    {
        name: "Invalid email rejection",
        data: { ...validUser, email: "invalid-email" },
        expected: false
    },
    {
        name: "Empty email rejection",
        data: { ...validUser, email: "" },
        expected: false
    },
    {
        name: "Empty password rejection",
        data: { ...validUser, password: "" },
        expected: false
    },
    {
        name: "Missing email rejection",
        data: { password: validUser.password },
        expected: false
    },
    {
        name: "Missing password rejection",
        data: { email: validUser.email },
        expected: false
    },
    {
        name: "Long password rejection",
        data: { ...validUser, password: "a".repeat(73) },
        expected: false
    },
    {
        name: "Unicode password rejection",
        data: { ...validUser, password: "😀".repeat(19) },
        expected: false
    },
    {
        name: "72-byte password acceptance",
        data: { ...validUser, password: "😀".repeat(18) },
        expected: true
    },
    {
        name: "Unauthorized role rejection",
        data: { ...validUser, role: "AICTE_ADMIN" },
        expected: false
    },
    {
        name: "Unauthorized institutionId rejection",
        data: { ...validUser, institutionId: "123456" },
        expected: false
    },
    {
        name: "Invalid password type rejection",
        data: { ...validUser, password: 12345678 },
        expected: false
    }
];

for (const test of tests) {
    const result = loginSchema.safeParse(test.data);

    assert.equal(result.success, test.expected, test.name);

    console.log(`${test.name}: PASSED`);
}

const normalized = loginSchema.parse({
    email: "  STUDENT@EXAMPLE.COM  ",
    password: validUser.password
});

assert.equal(normalized.email, "student@example.com");

console.log("Email normalization: PASSED");

const passwordCheck = loginSchema.parse({
    ...validUser,
    password: "  TestPassword123!  "
});

assert.equal(passwordCheck.password, "  TestPassword123!  ");

console.log("Password preservation: PASSED");

console.log("\nAll 14 login validation tests passed");
