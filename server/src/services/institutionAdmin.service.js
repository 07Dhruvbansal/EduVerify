const User = require("../models/User");
const Institution = require("../models/Institution");
const ROLES = require("../constants/roles");
const AppError = require("../utils/AppError");

const {
    APPROVAL_STATUS
} = require("../constants/institution.constants");

const assignAdmin = async (institutionId, userId) => {

    const institution = await Institution.findById(institutionId);

    if (!institution) {
        throw new AppError("Institution not found", 404);
    }

    if (
        !institution.isActive ||
        institution.approvalStatus !== APPROVAL_STATUS.APPROVED
    ) {
        throw new AppError(
            "Institution must be approved and active",
            409
        );
    }

    const user = await User.findById(userId)
        .select("+adminEligibility");

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.role === ROLES.INSTITUTION_ADMIN) {
        throw new AppError(
            "User is already assigned as an institution admin",
            409
        );
    }

    if (user.role !== ROLES.STUDENT) {
        throw new AppError(
            "User role is not eligible for assignment",
            409
        );
    }

    if (!user.isActive) {
        throw new AppError("User account is inactive", 409);
    }

    if (user.adminEligibility !== true) {
        throw new AppError(
            "User is not verified for administrative assignment",
            409
        );
    }

    if (user.institutionId !== null) {
        throw new AppError(
            "User already has an institution assignment",
            409
        );
    }

    const updatedUser = await User.findOneAndUpdate(
        {
            _id: userId,
            role: ROLES.STUDENT,
            isActive: true,
            adminEligibility: true,
            institutionId: null
        },
        {
            $set: {
                role: ROLES.INSTITUTION_ADMIN,
                institutionId: institution._id
            }
        },
        {
            new: true,
            runValidators: true
        }
    ).select("_id name email role institutionId isActive");

    if (!updatedUser) {
        throw new AppError(
            "User state changed. Please retry assignment",
            409
        );
    }

    return updatedUser;
};

const listAdmins = async (institutionId) => {

    const institution = await Institution.findById(institutionId)
        .select("_id institutionCode name approvalStatus isActive")
        .lean();

    if (!institution) {
        throw new AppError("Institution not found", 404);
    }

    const admins = await User.find({
        institutionId: institution._id,
        role: ROLES.INSTITUTION_ADMIN
    })
        .select("_id name email role institutionId isActive lastLogin createdAt")
        .sort({ createdAt: -1, _id: -1 })
        .lean();

    return {
        institution,
        totalAdmins: admins.length,
        activeAdmins: admins.filter(admin => admin.isActive).length,
        inactiveAdmins: admins.filter(admin => !admin.isActive).length,
        admins
    };
};

const reassignAdmin = async (userId, institutionId) => {

    const user = await User.findById(userId)
        .select("+adminEligibility");

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.role !== ROLES.INSTITUTION_ADMIN) {
        throw new AppError(
            "User is not an institution admin",
            409
        );
    }

    if (!user.isActive) {
        throw new AppError("User account is inactive", 409);
    }

    if (user.adminEligibility !== true) {
        throw new AppError(
            "User is not verified for administrative assignment",
            409
        );
    }

    if (!user.institutionId) {
        throw new AppError(
            "User has no existing institution assignment",
            409
        );
    }

    const institution = await Institution.findById(institutionId);

    if (!institution) {
        throw new AppError("Institution not found", 404);
    }

    if (
        !institution.isActive ||
        institution.approvalStatus !== APPROVAL_STATUS.APPROVED
    ) {
        throw new AppError(
            "Institution must be approved and active",
            409
        );
    }

    if (user.institutionId.equals(institution._id)) {
        throw new AppError(
            "User is already assigned to this institution",
            409
        );
    }

    const updatedUser = await User.findOneAndUpdate(
        {
            _id: userId,
            role: ROLES.INSTITUTION_ADMIN,
            institutionId: user.institutionId,
            isActive: true,
            adminEligibility: true
        },
        {
            $set: {
                institutionId: institution._id
            }
        },
        {
            new: true,
            runValidators: true
        }
    ).select("_id name email role institutionId isActive");

    if (!updatedUser) {
        throw new AppError(
            "User state changed. Please retry reassignment",
            409
        );
    }

    return updatedUser;
};


const revokeAdmin = async (institutionId, userId) => {

    const institution = await Institution.findById(institutionId);

    if (!institution) {
        throw new AppError("Institution not found", 404);
    }

    const user = await User.findById(userId);

    if (!user) {
        throw new AppError("User not found", 404);
    }

    if (user.role !== ROLES.INSTITUTION_ADMIN) {
        throw new AppError(
            "User is not an institution admin",
            409
        );
    }

    if (
        !user.institutionId ||
        !user.institutionId.equals(institution._id)
    ) {
        throw new AppError(
            "User is not assigned to this institution",
            409
        );
    }

    const updatedUser = await User.findOneAndUpdate(
        {
            _id: userId,
            role: ROLES.INSTITUTION_ADMIN,
            institutionId: institution._id
        },
        {
            $set: {
                role: ROLES.STUDENT,
                institutionId: null,
                adminEligibility: false,
                isActive: false
            }
        },
        {
            new: true,
            runValidators: true
        }
    ).select("_id name email role institutionId isActive");

    if (!updatedUser) {
        throw new AppError(
            "User state changed. Please retry revocation",
            409
        );
    }

    return updatedUser;
};
module.exports = {
    assignAdmin,
    listAdmins,
    reassignAdmin,
    revokeAdmin
};