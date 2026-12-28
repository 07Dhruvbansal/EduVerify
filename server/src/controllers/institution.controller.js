
const institutionService = require("../services/institution.service");

const {
    createInstitutionSchema,
    listInstitutionSchema,
    institutionIdSchema,
    updateInstitutionSchema,
    updateInstitutionStatusSchema
} = require("../validators/institution.validator");

const AppError = require("../utils/AppError");

const createInstitution = async (req, res) => {
    try {
        const result = createInstitutionSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution data",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        const institution = await institutionService.createInstitution(
            result.data,
            req.user._id
        );

        return res.status(201).json({
            success: true,
            message: "Institution created successfully",
            data: institution
        });

    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error("Institution creation error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const listInstitutions = async (req, res) => {
    try {
        const result = listInstitutionSchema.safeParse(req.query);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid query parameters",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        const resultData = await institutionService.listInstitutions(
            result.data
        );

        return res.status(200).json({
            success: true,
            data: resultData.institutions,
            pagination: resultData.pagination
        });

    } catch (error) {
        console.error("Institution listing error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const getInstitutionById = async (req, res) => {
    try {
        const result = institutionIdSchema.safeParse(req.params.id);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution ID"
            });
        }

        const institution = await institutionService.getInstitutionById(
            result.data
        );

        return res.status(200).json({
            success: true,
            data: institution
        });

    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error("Institution retrieval error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


const updateInstitution = async (req, res) => {
    try {
        const idResult = institutionIdSchema.safeParse(
            req.params.id
        );

        if (!idResult.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution ID"
            });
        }

        const result = updateInstitutionSchema.safeParse(
            req.body
        );

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution update data",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        const institution =
            await institutionService.updateInstitution(
                idResult.data,
                result.data
            );

        return res.status(200).json({
            success: true,
            message: "Institution updated successfully",
            data: institution
        });

    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error("Institution update error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};



const updateInstitutionStatus = async (req, res) => {
    try {
        const idResult = institutionIdSchema.safeParse(
            req.params.id
        );

        if (!idResult.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution ID"
            });
        }

        const result =
            updateInstitutionStatusSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid institution status data",
                errors: result.error.issues.map(issue => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        const institution =
            await institutionService.updateInstitutionStatus(
                idResult.data,
                result.data
            );

        return res.status(200).json({
            success: true,
            message: "Institution status updated successfully",
            data: institution
        });

    } catch (error) {
        if (error instanceof AppError) {
            return res.status(error.statusCode).json({
                success: false,
                message: error.message
            });
        }

        console.error(
            "Institution status update error:",
            error.name
        );

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};


module.exports = {
    createInstitution,
    listInstitutions,
    getInstitutionById,
    updateInstitution,
    updateInstitutionStatus
};
