const transactionModel = require('../models/transaction.model');
const ledgerModel = require('../models/ledger.model');
const accountModel = require('../models/account.model');
const userModel = require('../models/user.model');
const mongoose = require('mongoose');
const emailService = require('../services/email.service');

/**
 * * - Create a ne transaction:
 * The 10-step transfer flow:
 * 1. Validate request
 * 2. Validate idempotency key
 * 3. Check account status
 * 4. Derive sender balance from ledger
 * 5. Create transaction (PENDING)
 * 6. Create DEBIT ledger entry
 * 7. Create CREDIT ledger entry
 * 8. Mark transaction COMPLETED
 * 9. Commit MongoDB session
 * 10. Send email notification
 */

async function createTransaction(req, res){
    const {fromAccount, toAccount, amount, idempotencyKey} = req.body;

    /**
     * 1. Validate Request data
     */

    if (!fromAccount || !toAccount || !amount || typeof amount === "number" && number.isfinite(amount) || !idempotencyKey){
        return res.status(400).json({
            message: "fromAccount, toAccount, amount and idempotencyKey are required."
        })
    }

    const fromUserAccount = await accountModel.findOne({
        _id: fromAccount,
        user: req.user._id
    })

    const toUserAccount = await accountModel.findOne({
        _id: toAccount
    })

    if (!fromUserAccount || !toUserAccount){
        return res.status(404).json({
            message: "Invalid fromAccount or toAccount"
        })
    }

    /**
     * 2. Validate idempotency key
     */

    const isTransactionAlreadyExisting = await transactionModel.findOne({
        idempotencyKey: idempotencyKey
    })

    if (isTransactionAlreadyExisting){
        if(isTransactionAlreadyExisting.status === 'COMPLETED'){
            return res.status(200).json({
                message: "Transaction already processed",
                transaction: isTransactionAlreadyExisting
            })
        }

        if(isTransactionAlreadyExisting.status === 'PENDING'){
            return res.status(200).json({
                message: "Transaction is still processing",
                transaction: isTransactionAlreadyExisting
            })
        }

        if(isTransactionAlreadyExisting.status === 'FAILED'){
            return res.status(500).json({
                message: "Transaction processing failed, please retry",
                transaction: isTransactionAlreadyExisting
            })
        }

        if(isTransactionAlreadyExisting.status === 'REVERSED'){
            return res.status(200).json({
                message: "Transaction was reversed, please retry",
                transaction: isTransactionAlreadyExisting
            })
        }
    }

    /**
     * 3. Check Account Status
     */

    if (fromUserAccount.status!='ACTIVE' || toUserAccount.status!='ACTIVE'){
        return res.status(400).json({
            message: "Both fromAccount and toAccount must be active to process the transaction"
        })
    }

    /**
     * 4. Derive sender balance from ledger
     */
    const balance = await fromUserAccount.getBalance();

    if (balance<amount){
        return res.status(400).json({
            message: `Insufficient balance. Current balance is ${balance}. Requested amount is ${amount}`
        })
    }
    
    /**
     * Nesting the transaction session in a try-catch block to handle the transaction concurrency error (giving proper error instead of internal server error 500 breaking the application run)
     */
    try{
        /** 
         * Creating a new transaction, either everything below is saved to DB, or nothing gets saved if there was failure in any step.
         * This prevents incomplete transactions to be marked as COMPLETED.
        */

        const session = await mongoose.startSession();
        session.startTransaction();

        /**
         * 5. Create Transaction (Pending)
         */

        const transaction = (await transactionModel.create([{
            fromAccount,
            toAccount,
            amount,
            idempotencyKey,
            status: "PENDING"
        }], {session}))[0]

        /**
         * 6. Create DEBIT Ledger entry
         */

        const debitLedgerEntry = await ledgerModel.create([{
            account: fromAccount,
            amount: amount,
            transaction: transaction._id,
            type: "DEBIT"
        }], {session})

        
        /**
         * To mimic the time delay within a real life transaction
         */

        await (()=>{
            return new Promise((resolve) => setTimeout(resolve, 15*1000));
        })()

        /**
         * 7. Create CREATE Ledger entry
         */

        const creditLedgerEntry = await ledgerModel.create([{
            account: toAccount,
            amount: amount,
            transaction: transaction._id,
            type: "CREDIT"
        }], {session})

        /**
         * 8. Mark transaction COMPLETED
         */

        await transactionModel.findOneAndUpdate(
            {_id: transaction._id},
            {status: "COMPLETED"},
            {session}
        )

        /**
         * 9. Commit mongodb session
         */

        await session.commitTransaction()
        session.endSession();

        /**
         * 10. Send email notification
         */

        await emailService.sendTransactionEmail(req.user.email, req.user.name, amount, toAccount);

        return res.status(201).json({
            message: "Transaction completed successfully",
            transaction: transaction
        });
    } 
    catch(error){
        return res.status(400).json({
            message: "Transaction is Pending due to some issue, please try after some time"
        })
    }
}

async function createInitialFundsTransaction(req, res){
    const {toAccount, amount, idempotencyKey} = req.body;

    if (!toAccount || !amount || !idempotencyKey){
        return res.status(400).json({
            message: "toAccount, amount and idempotencyKey are required"
        })
    }

    const toUserAccount = await accountModel.findOne({
        _id: toAccount
    })

    if (!toUserAccount){
        return res.status(400).json({
            message: "Invalid toAccount"
        })
    }

    /**
     * For a transaction, we always need a from account
     */

    const fromUserAccount = await accountModel.findOne({
        user: req.user._id,
        status: "ACTIVE"
    });

    /**
     * In case the system user account was accidently removed from the db
     */
    if(!fromUserAccount){
        return res.status(400).json({
            message: "System user account not found"
        })
    }

    try{
        const session = await mongoose.startSession()
        session.startTransaction()

        const transaction = (await transactionModel.create([{
            fromAccount: fromUserAccount._id,
            toAccount,
            amount, 
            idempotencyKey,
            status: "PENDING"
        }], {session}))[0]

        const debitLedgerEntry = await ledgerModel.create([{
            account: fromUserAccount._id,
            amount: amount,
            transaction: transaction._id,
            type: "DEBIT"
        }], {session})

        /**
         * To mimic the time delay within a real life transaction
         */

        await (()=>{
            return new Promise((resolve) => setTimeout(resolve, 15*1000));
        })()

        const creditLedgerEntry = await ledgerModel.create([{
            account: toUserAccount._id,
            amount: amount,
            transaction: transaction._id,
            type: "CREDIT"
        }], {session})

        await transactionModel.findOneAndUpdate(
            {_id: transaction._id},
            {status: "COMPLETED"},
            {session}
        )

        await session.commitTransaction();
        session.endSession();

        return res.status(201).json({
            message: "Initial funds transaction completed successfully",
            transaction: transaction
        })
    } 
    catch(error){
        await transactionModel.findOneAndUpdate(
            {idempotencyKey: idempotencyKey},
            {status: "FAILED"}
        )

        return res.status(500).json({
            message: "Transaction failed due to internal server error",
            error: error.message
        })
    }
}

module.exports = {createTransaction, createInitialFundsTransaction}