const ROLES = require("../constants/roles");

const authorize = (...allowedRoles) => {
    if (
        allowedRoles.length === 0 ||
        allowedRoles.some(
            role => !Object.values(ROLES).includes(role)
        )
    ) {
        throw new Error("Invalid authorization configuration");
    }

    return (req, res, next) => {
        if (!req.user) {
            return res.status(401).json({
                success: false,
                message: "Authentication required"
            });
        }

        if (!allowedRoles.includes(req.user.role)) {
            return res.status(403).json({
                success: false,
                message: "Access denied. Insufficient permissions."
            });
        }

        next();
    };
};

module.exports = { authorize };