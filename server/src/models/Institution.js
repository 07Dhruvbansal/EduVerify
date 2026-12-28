
const mongoose = require("mongoose");

const {
    INSTITUTION_TYPES,
    APPROVAL_STATUS
} = require("../constants/institution.constants");

const addressSchema = new mongoose.Schema(
    {
        city: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        district: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        state: {
            type: String,
            required: true,
            trim: true,
            maxlength: 100
        },

        pinCode: {
            type: String,
            required: true,
            match: /^[1-9][0-9]{5}$/
        },

        country: {
            type: String,
            default: "India",
            enum: ["India"]
        }
    },
    {
        _id: false
    }
);

const institutionSchema = new mongoose.Schema(
    {
        institutionCode: {
            type: String,
            required: true,
            unique: true,
            trim: true,
            uppercase: true,
            maxlength: 100
        },

        name: {
            type: String,
            required: true,
            trim: true,
            minlength: 2,
            maxlength: 200
        },

        institutionType: {
            type: String,
            required: true,
            enum: Object.values(INSTITUTION_TYPES)
        },

        email: {
            type: String,
            required: true,
            trim: true,
            lowercase: true,
            maxlength: 254,
            match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/
        },

        phone: {
            type: String,
            trim: true,
            match: /^\+?[0-9]{10,15}$/
        },

        address: {
            type: addressSchema,
            required: true
        },

        approvalStatus: {
            type: String,
            enum: Object.values(APPROVAL_STATUS),
            default: APPROVAL_STATUS.PENDING,
            required: true
        },

        isActive: {
            type: Boolean,
            default: true,
            required: true
        },

        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true
        }
    },
    {
        timestamps: true
    }
);

institutionSchema.index({
    "address.state": 1,
    approvalStatus: 1
});

module.exports = mongoose.model(
    "Institution",
    institutionSchema
);
