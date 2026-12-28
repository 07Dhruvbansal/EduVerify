
const Institution = require("../models/Institution");
const AppError = require("../utils/AppError");

const createInstitution = async (institutionData, adminId) => {
    try {
        const institution = await Institution.create({
            ...institutionData,
            createdBy: adminId,
            isActive: true
        });

        return institution;

    } catch (error) {
        if (
            error.code === 11000 &&
            error.keyPattern?.institutionCode === 1
        ) {
            throw new AppError(
                "Institution with this code already exists",
                409
            );
        }

        throw error;
    }
};


const escapeRegex = (value) => {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const listInstitutions = async (options) => {
    const {
        page,
        limit,
        search,
        institutionType,
        approvalStatus,
        state,
        isActive
    } = options;

    const filter = {};

    if (institutionType) {
        filter.institutionType = institutionType;
    }

    if (approvalStatus) {
        filter.approvalStatus = approvalStatus;
    }

    if (state) {
        filter["address.state"] = state;
    }

    if (typeof isActive === "boolean") {
        filter.isActive = isActive;
    }

    if (search) {
        const safeSearch = escapeRegex(search);

        filter.$or = [
            {
                name: {
                    $regex: safeSearch,
                    $options: "i"
                }
            },
            {
                institutionCode: {
                    $regex: safeSearch,
                    $options: "i"
                }
            }
        ];
    }

    const skip = (page - 1) * limit;

    const [institutions, total] = await Promise.all([
        Institution.find(filter)
            .sort({ createdAt: -1, _id: -1 })
            .skip(skip)
            .limit(limit)
            .lean(),

        Institution.countDocuments(filter)
    ]);

    return {
        institutions,
        pagination: {
            page,
            limit,
            total,
            totalPages: Math.ceil(total / limit)
        }
    };
};

const getInstitutionById = async (institutionId) => {
    const institution = await Institution.findById(
        institutionId
    ).lean();

    if (!institution) {
        throw new AppError(
            "Institution not found",
            404
        );
    }

    return institution;
};



const updateInstitution = async (institutionId, updateData) => {
    const institution = await Institution.findByIdAndUpdate(
        institutionId,
        {
            $set: updateData
        },
        {
            new: true,
            runValidators: true
        }
    );

    if (!institution) {
        throw new AppError("Institution not found", 404);
    }

    return institution;
};



const updateInstitutionStatus = async (institutionId, statusData) => {
    const institution = await Institution.findByIdAndUpdate(
        institutionId,
        {
            $set: statusData
        },
        {
            new: true,
            runValidators: true
        }
    );

    if (!institution) {
        throw new AppError("Institution not found", 404);
    }

    return institution;
};


module.exports = {
    createInstitution,
    listInstitutions,
    getInstitutionById,
    updateInstitution,
    updateInstitutionStatus
};
