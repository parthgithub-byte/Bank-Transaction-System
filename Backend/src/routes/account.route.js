const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const accountController = require('../controllers/account.controller');

const router = express.Router();

router.post("/api/accounts", authMiddleware.authMiddleware, accountController.createAccountController);


/**
 * - GET /api/accounts/
 * - GET all accounts of the logged in user
 * - Protected Route
 */
router.get("/", authMiddleware.authMiddleware, authController.getUserAccountsController);

module.exports = router;