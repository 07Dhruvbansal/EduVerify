const { z } = require("zod");

const objectIdSchema = z.string().regex(
    /^[a-fA-F0-9]{24}$/,
    "Invalid MongoDB ObjectId"
);

const institutionParamsSchema = z.object({
    id: objectIdSchema
}).strict();

const assignAdminSchema = z.object({
    userId: objectIdSchema
}).strict();

const adminParamsSchema = z.object({
    userId: objectIdSchema
}).strict();

const reassignAdminSchema = z.object({
    institutionId: objectIdSchema
}).strict();

const revokeAdminParamsSchema = z.object({
    id: objectIdSchema,
    userId: objectIdSchema
}).strict();

module.exports = {
    institutionParamsSchema,
    assignAdminSchema,
    adminParamsSchema,
    reassignAdminSchema,
    revokeAdminParamsSchema
};