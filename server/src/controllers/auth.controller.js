const User = require("../models/User");
const ROLES = require("../constants/roles");
const { registerSchema } = require("../validators/auth.validator");

const register = async (req, res) => {
    try {
        const result = registerSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid registration data",
                errors: result.error.issues.map((issue) => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        const { name, email, password } = result.data;

        const existingUser = await User.findOne({ email });

        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "Unable to register with this email"
            });
        }

        const user = await User.create({
            name,
            email,
            password,
            role: ROLES.STUDENT,
            isActive: false
        });

        return res.status(201).json({
            success: true,
            message: "Account created. Verification pending.",
            data: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                isActive: user.isActive
            }
        });

    } catch (error) {
        if (error.code === 11000) {
            return res.status(409).json({
                success: false,
                message: "Unable to register with this email"
            });
        }

        console.error("Registration error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

module.exports = { register };