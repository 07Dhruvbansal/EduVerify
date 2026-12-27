const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const express = require("express");
const cookieParser = require("cookie-parser");
const request = require("supertest");
const mongoose = require("mongoose");
const crypto = require("node:crypto");

const {
    connectTestDB,
    disconnectTestDB
} = require("./helpers/testDb");

const User = require("../src/models/User");
const ROLES = require("../src/constants/roles");
const generateToken = require("../src/utils/generateToken");

const {
    protect
} = require("../src/middleware/auth.middleware");

const {
    authorize
} = require("../src/middleware/role.middleware");

const app = express();

app.use(express.json());
app.use(cookieParser());

const endpoints = [
    {
        path: "/aicte",
        allowedRoles: [ROLES.AICTE_ADMIN]
    },
    {
        path: "/institution",
        allowedRoles: [ROLES.INSTITUTION_ADMIN]
    },
    {
        path: "/student",
        allowedRoles: [ROLES.STUDENT]
    },
    {
        path: "/verifier",
        allowedRoles: [ROLES.VERIFIER]
    },
    {
        path: "/admins",
        allowedRoles: [
            ROLES.AICTE_ADMIN,
            ROLES.INSTITUTION_ADMIN
        ]
    }
];

for (const endpoint of endpoints) {
    app.get(
        endpoint.path,
        protect,
        authorize(...endpoint.allowedRoles),
        (req, res) => {
            res.status(200).json({
                success: true,
                message: "Access granted",
                role: req.user.role
            });
        }
    );
}

const users = {};
const createdUserIds = [];

before(async () => {
    await connectTestDB();

    assert.equal(
        mongoose.connection.name,
        "eduverify_test"
    );

    for (const role of Object.values(ROLES)) {
        const userData = {
            name: `RBAC Test ${role}`,
            email: `rbac-${crypto.randomUUID()}@example.com`,
            password: crypto.randomBytes(24).toString("hex"),
            role,
            isActive: true
        };

        if (role === ROLES.INSTITUTION_ADMIN) {
            userData.institutionId =
                new mongoose.Types.ObjectId();
        }

        const user = await User.create(userData);

        createdUserIds.push(user._id);

        users[role] = {
            id: user._id,
            token: generateToken(user._id)
        };
    }
});

after(async () => {
    try {
        if (
            mongoose.connection.readyState === 1 &&
            mongoose.connection.name === "eduverify_test" &&
            createdUserIds.length > 0
        ) {
            await User.deleteMany({
                _id: { $in: createdUserIds }
            });
        }
    } finally {
        await disconnectTestDB();
    }
});

for (const role of Object.values(ROLES)) {
    for (const endpoint of endpoints) {
        test(`${role} accessing ${endpoint.path}`, async () => {
            const response = await request(app)
                .get(endpoint.path)
                .set(
                    "Cookie",
                    `accessToken=${users[role].token}`
                );

            if (endpoint.allowedRoles.includes(role)) {
                assert.equal(response.status, 200);
                assert.equal(response.body.success, true);
                assert.equal(response.body.role, role);
            } else {
                assert.equal(response.status, 403);
                assert.equal(response.body.success, false);

                assert.equal(
                    response.body.message,
                    "Access denied. Insufficient permissions."
                );
            }
        });
    }
}

for (const endpoint of endpoints) {
    test(`Unauthenticated access to ${endpoint.path}`, async () => {
        const response = await request(app)
            .get(endpoint.path);

        assert.equal(response.status, 401);
        assert.equal(response.body.success, false);

        assert.equal(
            response.body.message,
            "Authentication required"
        );
    });
}

test("Empty authorization configuration rejection", () => {
    assert.throws(
        () => authorize(),
        /Invalid authorization configuration/
    );
});

test("Invalid role configuration rejection", () => {
    assert.throws(
        () => authorize("SUPER_ADMIN"),
        /Invalid authorization configuration/
    );
});

test("Mixed valid and invalid role rejection", () => {
    assert.throws(
        () => authorize(ROLES.STUDENT, "INVALID_ROLE"),
        /Invalid authorization configuration/
    );
});