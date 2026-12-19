const {Router} = require('express')
const transactionController = require('../controllers/transaction.controller')

const transactionRoutes = Router();

/**
 * - POST /api/transactions/create
 * - Create a new transaction 
 */

transactionRoutes.post("/create", authMiddleware.authMiddleware, transactionController.createTransaction);

/**
 * - POST /api/transactions/system/initial-funds
 */

transactionRoutes.post("/system/initial-funds", authMiddeware.authSystemUserMiddleware, transactionController.createInitialFundsTransaction);

module.exports = transactionRoutes;