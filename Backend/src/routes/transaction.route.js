const {Router} = require('express')
const transactionController = require('../controllers/transaction.controller')

const transactionRoutes = Router();

transactionRoutes.post("/create", authMiddleware.authMiddleware, transactionController.createTransaction);

module.exports = transactionRoutes;