const User = require("../models/User");
const ROLES = require("../constants/roles");
const { registerSchema, loginSchema } = require("../validators/auth.validator");
const generateToken = require("../utils/generateToken");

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

const login = async (req, res) => {
    try {
        const result = loginSchema.safeParse(req.body);

        if (!result.success) {
            return res.status(400).json({
                success: false,
                message: "Invalid login data",
                errors: result.error.issues.map((issue) => ({
                    field: issue.path.join("."),
                    message: issue.message
                }))
            });
        }

        const { email, password } = result.data;

        const user = await User.findOne({ email })
            .select("+password");

        if (!user || !(await user.comparePassword(password))) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password"
            });
        }

        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Account is inactive or verification is pending"
            });
        }

        const token = generateToken(user._id);

        user.lastLogin = new Date();
        await user.save();

        res.cookie("accessToken", token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === "production",
            sameSite: "strict",
            path: "/",
            maxAge: 60 * 60 * 1000
        });

        return res.status(200).json({
            success: true,
            message: "Login successful",
            data: {
                id: user._id,
                name: user.name,
                email: user.email,
                role: user.role,
                institutionId: user.institutionId,
                lastLogin: user.lastLogin
            }
        });

    } catch (error) {
        console.error("Login error:", error.name);

        return res.status(500).json({
            success: false,
            message: "Internal server error"
        });
    }
};

const getMe = (req, res) => {
    return res.status(200).json({
        success: true,
        data: {
            id: req.user._id,
            name: req.user.name,
            email: req.user.email,
            role: req.user.role,
            institutionId: req.user.institutionId,
            isActive: req.user.isActive
        }
    });
};

const logout = (req, res) => {
    res.clearCookie("accessToken", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "strict",
        path: "/"
    });

    return res.status(200).json({
        success: true,
        message: "Logout successful"
    });
};

module.exports = { register, login, getMe, logout };