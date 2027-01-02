const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");
const ROLES = require("../constants/roles");

const userSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 100
        },

        email: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },

        password: {
            type: String,
            required: true,
            minlength: 8,
            select: false
        },

        role: {
            type: String,
            enum: Object.values(ROLES),
            default: ROLES.STUDENT
        },

        institutionId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Institution",
            default: null,
            required: function () {
                return this.role === ROLES.INSTITUTION_ADMIN;
            }
        },

        adminEligibility: {
            type: Boolean,
            default: false,
            select: false
        },

        isActive: {
            type: Boolean,
            default: true
        },

        lastLogin: {
            type: Date,
            default: null
        }
    },
    {
        timestamps: true
    }
);

userSchema.pre("save", async function () {
    if (!this.isModified("password")) {
        return;
    }

    if (Buffer.byteLength(this.password, "utf8") > 72) {
        throw new Error("Password exceeds bcrypt byte limit");
    }

    this.password = await bcrypt.hash(this.password, 12);
});

userSchema.methods.comparePassword = async function (password) {
    return await bcrypt.compare(password, this.password);
};

module.exports = mongoose.model("User", userSchema);