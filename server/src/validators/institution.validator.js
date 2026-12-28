
const { z } = require("zod");

const {
    INSTITUTION_TYPES,
    APPROVAL_STATUS
} = require("../constants/institution.constants");

const addressSchema = z.object({
    city: z.string().trim().min(1).max(100),

    district: z.string().trim().min(1).max(100),

    state: z.string().trim().min(1).max(100),

    pinCode: z.string().regex(/^[1-9][0-9]{5}$/),

    country: z.literal("India").default("India")
}).strict();

const createInstitutionSchema = z.object({
    institutionCode: z.string()
        .trim()
        .min(1)
        .max(100)
        .toUpperCase(),

    name: z.string()
        .trim()
        .min(2)
        .max(200),

    institutionType: z.enum(
        Object.values(INSTITUTION_TYPES)
    ),

    email: z.string()
        .trim()
        .email()
        .max(254)
        .toLowerCase(),

    phone: z.string()
        .trim()
        .regex(/^\+?[0-9]{10,15}$/)
        .optional(),

    address: addressSchema,

    approvalStatus: z.enum(
        Object.values(APPROVAL_STATUS)
    ).default(APPROVAL_STATUS.PENDING)
}).strict();


const listInstitutionSchema = z.object({
    page: z.string()
        .regex(/^[1-9][0-9]*$/)
        .transform(Number)
        .pipe(z.number().int().min(1).max(100000))
        .optional()
        .transform(value => value ?? 1),

    limit: z.string()
        .regex(/^[1-9][0-9]*$/)
        .transform(Number)
        .pipe(z.number().int().min(1).max(100))
        .optional()
        .transform(value => value ?? 20),

    search: z.string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    institutionType: z.enum(
        Object.values(INSTITUTION_TYPES)
    ).optional(),

    approvalStatus: z.enum(
        Object.values(APPROVAL_STATUS)
    ).optional(),

    state: z.string()
        .trim()
        .min(1)
        .max(100)
        .optional(),

    isActive: z.enum(["true", "false"])
        .transform(value => value === "true")
        .optional()
}).strict();

const institutionIdSchema = z.string()
    .regex(/^[a-fA-F0-9]{24}$/);




const updateInstitutionSchema = z.object({
    name: z.string()
        .trim()
        .min(2)
        .max(200)
        .optional(),

    institutionType: z.enum(
        Object.values(INSTITUTION_TYPES)
    ).optional(),

    email: z.string()
        .trim()
        .email()
        .max(254)
        .toLowerCase()
        .optional(),

    phone: z.string()
        .trim()
        .regex(/^\+?[0-9]{10,15}$/)
        .optional(),

    address: addressSchema.optional()

}).strict().refine(
    data => Object.keys(data).length > 0,
    {
        message: "At least one field must be provided"
    }
);


const updateInstitutionStatusSchema = z.object({
    approvalStatus: z.enum(
        Object.values(APPROVAL_STATUS)
    ).optional(),

    isActive: z.boolean().optional()

}).strict().refine(
    data => Object.keys(data).length > 0,
    {
        message: "At least one status field must be provided"
    }
);



module.exports = {
    createInstitutionSchema,
    listInstitutionSchema,
    institutionIdSchema,
    updateInstitutionSchema,
    updateInstitutionStatusSchema
};