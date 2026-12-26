const mongoose = require("mongoose");
const ROLES = require("../constants/roles");

const restrictToInstitution = (req, res, next) => {
    if (!req.user) {
        return res.status(401).json({
            success: false,
            message: "Authentication required"
        });
    }

    if (req.user.role !== ROLES.INSTITUTION_ADMIN) {
        return res.status(403).json({
            success: false,
            message: "Access denied"
        });
    }

    if (
        !req.user.institutionId ||
        !mongoose.isValidObjectId(req.user.institutionId)
    ) {
        return res.status(403).json({
            success: false,
            message: "Institution assignment required"
        });
    }

    req.institutionId = req.user.institutionId;

    next();
};

module.exports = { restrictToInstitution };