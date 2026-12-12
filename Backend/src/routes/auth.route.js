const express = require('express');
const authController = require('../controllers/auth.controller');

const router = express.Router();

router.post('/register', authController.userRegiserController);

roter.post("/login", authController.userLoginController);

module.exports = router