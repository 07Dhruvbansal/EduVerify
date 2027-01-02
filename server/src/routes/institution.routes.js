const express = require("express");

const {
    createInstitution,
    listInstitutions,
    getInstitutionById,
    updateInstitution,
    updateInstitutionStatus
} = require("../controllers/institution.controller");

const {
    assignAdmin,
    listAdmins,
    revokeAdmin
} = require("../controllers/institutionAdmin.controller");

const { protect } = require("../middleware/auth.middleware");
const { authorize } = require("../middleware/role.middleware");
const ROLES = require("../constants/roles");

const router = express.Router();

router.use(protect, authorize(ROLES.AICTE_ADMIN));

router.post("/", createInstitution);
router.get("/", listInstitutions);
router.get("/:id", getInstitutionById);
router.patch("/:id", updateInstitution);
router.patch("/:id/status", updateInstitutionStatus);

router.post("/:id/admins", assignAdmin);
router.get("/:id/admins", listAdmins);
router.delete("/:id/admins/:userId", revokeAdmin);

module.exports = router;