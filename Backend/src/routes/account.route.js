const express = require('express');
const authMiddleware = require('../middlewares/auth.middleware');
const accountController = require('../controllers/account.controller');

const router = express.Router();

router.post("/api/accounts", authMiddleware.authMiddleware, accountController.createAccountController);

module.exports = router;