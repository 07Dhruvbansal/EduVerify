const institutionAdminService = require("../services/institutionAdmin.service");
const AppError = require("../utils/AppError");

const {
    institutionParamsSchema,
    assignAdminSchema,
    adminParamsSchema,
    reassignAdminSchema,
    revokeAdminParamsSchema
} = require("../validators/institutionAdmin.validator");

const validationError = (res, result) => {
    return res.status(400).json({
        success: false,
        message: "Invalid request data",
        errors: result.error.issues.map(issue => ({
            field: issue.path.join("."),
            message: issue.message
        }))
    });
};

const handleError = (res, error) => {

    if (error instanceof AppError) {
        return res.status(error.statusCode).json({
            success: false,
            message: error.message
        });
    }

    console.error("Institution admin error:", error.name);

    return res.status(500).json({
        success: false,
        message: "Internal server error"
    });
};

const assignAdmin = async (req, res) => {
    try {
        const params = institutionParamsSchema.safeParse(req.params);

        if (!params.success) {
            return validationError(res, params);
        }

        const body = assignAdminSchema.safeParse(req.body);

        if (!body.success) {
            return validationError(res, body);
        }

        const admin = await institutionAdminService.assignAdmin(
            params.data.id,
            body.data.userId
        );

        return res.status(200).json({
            success: true,
            message: "Institution admin assigned successfully",
            data: admin
        });

    } catch (error) {
        return handleError(res, error);
    }
};

const listAdmins = async (req, res) => {
    try {
        const params = institutionParamsSchema.safeParse(req.params);

        if (!params.success) {
            return validationError(res, params);
        }

        const result = await institutionAdminService.listAdmins(
            params.data.id
        );

        return res.status(200).json({
            success: true,
            data: result
        });

    } catch (error) {
        return handleError(res, error);
    }
};

const reassignAdmin = async (req, res) => {
    try {
        const params = adminParamsSchema.safeParse(req.params);

        if (!params.success) {
            return validationError(res, params);
        }

        const body = reassignAdminSchema.safeParse(req.body);

        if (!body.success) {
            return validationError(res, body);
        }

        const admin = await institutionAdminService.reassignAdmin(
            params.data.userId,
            body.data.institutionId
        );

        return res.status(200).json({
            success: true,
            message: "Institution admin reassigned successfully",
            data: admin
        });

    } catch (error) {
        return handleError(res, error);
    }
};

const revokeAdmin = async (req, res) => {
    try {
        const params = revokeAdminParamsSchema.safeParse(req.params);

        if (!params.success) {
            return validationError(res, params);
        }

        const admin = await institutionAdminService.revokeAdmin(
            params.data.id,
            params.data.userId
        );

        return res.status(200).json({
            success: true,
            message: "Institution admin revoked successfully",
            data: admin
        });

    } catch (error) {
        return handleError(res, error);
    }
};

module.exports = {
    assignAdmin,
    listAdmins,
    reassignAdmin,
    revokeAdmin
};