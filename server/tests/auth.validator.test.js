const assert = require("node:assert/strict");
const { registerSchema } = require("../src/validators/auth.validator");

const validUser = {
    name: "Test Student",
    email: "student@example.com",
    password: "TestPassword123!"
};

const tests = [
    {
        name: "Valid registration",
        data: validUser,
        expected: true
    },
    {
        name: "Invalid email rejection",
        data: { ...validUser, email: "invalid-email" },
        expected: false
    },
    {
        name: "Empty name rejection",
        data: { ...validUser, name: "" },
        expected: false
    },
    {
        name: "Short password rejection",
        data: { ...validUser, password: "123" },
        expected: false
    },
    {
        name: "Long password rejection",
        data: { ...validUser, password: "a".repeat(73) },
        expected: false
    },
    {
        name: "Unicode password byte limit",
        data: { ...validUser, password: "😀".repeat(19) },
        expected: false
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
        name: "Missing password rejection",
        data: {
            name: validUser.name,
            email: validUser.email
        },
        expected: false
    }
];

for (const test of tests) {
    const result = registerSchema.safeParse(test.data);

    assert.equal(result.success, test.expected, test.name);

    console.log(`${test.name}: PASSED`);
}

const normalized = registerSchema.parse({
    ...validUser,
    name: "  Test Student  ",
    email: "  STUDENT@EXAMPLE.COM  "
});

assert.equal(normalized.email, "student@example.com");
assert.equal(normalized.name, "Test Student");

console.log("Email normalization: PASSED");
console.log("Name trimming: PASSED");

console.log("\nAll registration validation tests passed");