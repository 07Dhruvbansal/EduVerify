const jwt = require("jsonwebtoken");
const assert = require("node:assert/strict");
const mongoose = require("mongoose");
const crypto = require("node:crypto");
const { test } = require("node:test");

const generateToken = require("../src/utils/generateToken");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = crypto.randomBytes(64).toString("hex");
process.env.JWT_EXPIRES_IN = "1h";

const userId = new mongoose.Types.ObjectId().toString();

const verifyToken = (token) => {
    return jwt.verify(token, process.env.JWT_SECRET, {
        algorithms: ["HS256"]
    });
};

test("Token generation", () => {
    const token = generateToken(userId);

    assert.equal(typeof token, "string");
    assert.equal(token.split(".").length, 3);
});

test("Correct user ID verification", () => {
    const decoded = verifyToken(generateToken(userId));

    assert.equal(decoded.sub, userId);
});

test("Expiration configuration", () => {
    const decoded = verifyToken(generateToken(userId));

    assert.ok(decoded.exp > decoded.iat);
});

test("Wrong secret rejection", () => {
    const token = generateToken(userId);

    assert.throws(() => {
        jwt.verify(token, "incorrect-secret", {
            algorithms: ["HS256"]
        });
    }, jwt.JsonWebTokenError);
});

test("Tampered token rejection", () => {
    const parts = generateToken(userId).split(".");

    parts[1] = Buffer.from(
        JSON.stringify({ sub: "fake-user" })
    ).toString("base64url");

    assert.throws(() => {
        verifyToken(parts.join("."));
    }, jwt.JsonWebTokenError);
});

test("Expired token rejection", () => {
    const token = jwt.sign(
        { sub: userId },
        process.env.JWT_SECRET,
        {
            expiresIn: -1,
            algorithm: "HS256"
        }
    );

    assert.throws(() => {
        verifyToken(token);
    }, jwt.TokenExpiredError);
});

test("Incorrect algorithm rejection", () => {
    const token = jwt.sign(
        { sub: userId },
        process.env.JWT_SECRET,
        {
            expiresIn: "1h",
            algorithm: "HS384"
        }
    );

    assert.throws(() => {
        verifyToken(token);
    }, jwt.JsonWebTokenError);
});

test("Sensitive payload exclusion", () => {
    const decoded = verifyToken(generateToken(userId));

    assert.deepEqual(
        Object.keys(decoded).sort(),
        ["exp", "iat", "sub"]
    );
});

test("Missing secret rejection", () => {
    const originalSecret = process.env.JWT_SECRET;

    try {
        delete process.env.JWT_SECRET;

        assert.throws(
            () => generateToken(userId),
            /JWT_SECRET is not configured/
        );
    } finally {
        process.env.JWT_SECRET = originalSecret;
    }
});

test("Default expiration verification", () => {
    const originalExpiry = process.env.JWT_EXPIRES_IN;

    try {
        delete process.env.JWT_EXPIRES_IN;

        const decoded = verifyToken(generateToken(userId));

        assert.equal(decoded.exp - decoded.iat, 3600);
    } finally {
        process.env.JWT_EXPIRES_IN = originalExpiry;
    }
});

test("Exact configured expiration", () => {
    const originalExpiry = process.env.JWT_EXPIRES_IN;

    try {
        process.env.JWT_EXPIRES_IN = "15m";

        const decoded = verifyToken(generateToken(userId));

        assert.equal(decoded.exp - decoded.iat, 900);
    } finally {
        process.env.JWT_EXPIRES_IN = originalExpiry;
    }
});

test("Malformed token rejection", () => {
    assert.throws(() => {
        verifyToken("invalid-token");
    }, jwt.JsonWebTokenError);
});