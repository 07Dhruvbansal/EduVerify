const express = require("express");

const {
    reassignAdmin
} = require("../controllers/institutionAdmin.controller");

const { protect } = require("../middleware/auth.middleware");
const { authorize } = require("../middleware/role.middleware");
const ROLES = require("../constants/roles");

const router = express.Router();

router.use(protect, authorize(ROLES.AICTE_ADMIN));

router.patch("/:userId/reassign", reassignAdmin);

module.exports = router;