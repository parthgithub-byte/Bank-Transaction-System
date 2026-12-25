# Bank Transaction System

A Node.js and Express backend for user accounts and ledger-based bank transfers. It uses MongoDB through Mongoose, JWT authentication, and Nodemailer for email notifications.

## Contents

- [Features](#features)
- [Technology](#technology)
- [Getting started](#getting-started)
- [Environment configuration](#environment-configuration)
- [API](#api)
- [Data model](#data-model)
- [Development notes](#development-notes)

## Features

- Register and log in users with hashed passwords and JWTs.
- Protect routes using a JWT from the `token` cookie or an `Authorization: Bearer` header.
- Create accounts, list the signed-in user's accounts, and retrieve account balances.
- Process transfers with transaction records, debit and credit ledger entries, and idempotency keys.
- Support initial-funds transfers initiated by an authenticated system user.
- Send registration and transaction email notifications.
- Reject blacklisted tokens during authentication; blacklist records expire after three days.

## Technology

- Node.js (CommonJS)
- Express 5
- MongoDB and Mongoose
- JSON Web Tokens (`jsonwebtoken`)
- `bcryptjs` for password hashing
- Nodemailer with Gmail OAuth2 for email

## Getting started

### Prerequisites

- Node.js and npm
- A MongoDB deployment that supports multi-document transactions. MongoDB Atlas works; a local deployment must be configured as a replica set.
- Gmail OAuth2 credentials if email notifications are required

### Install and run

From the repository root:

```bash
cd Backend
npm install
```

Create `Backend/.env` as described in [Environment configuration](#environment-configuration), then run the server:

```bash
# Development (restarts when files change)
npm run dev

# Standard start
npm start
```

The server listens on `http://localhost:3000`.

## Environment configuration

Create a `.env` file inside `Backend/`. Do not commit real credentials or share them publicly.

```dotenv
MONGO_URI=<MongoDB connection string>
JWT_SECRET=<long random secret>

# Required only for Gmail OAuth2 email delivery
EMAIL_USER=<sender email address>
CLIENT_ID=<Google OAuth client ID>
CLIENT_SECRET=<Google OAuth client secret>
REFRESH_TOKEN=<Google OAuth refresh token>
```

`MONGO_URI` and `JWT_SECRET` are needed for the server's database and authentication flows. Email credentials are used by the notification service. The backend's `.gitignore` excludes `.env` files.

## API

All request and response bodies use JSON. Protected endpoints accept the JWT returned by registration or login in either the `token` cookie or the `Authorization` header:

```http
Authorization: Bearer <token>
```

### Authentication

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/auth/register` | Public | Register a user |
| `POST` | `/api/auth/login` | Public | Log in and receive a JWT |

Register with:

```json
{
  "name": "Alex Morgan",
  "email": "alex@example.com",
  "password": "replace-with-a-password"
}
```

Login accepts `email` and `password`.

### Accounts

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/account` | Authenticated | Create an account for the signed-in user |
| `GET` | `/api/account` | Authenticated | List the signed-in user's accounts |
| `GET` | `/api/account/balance/:accountId` | Authenticated | Get the balance of an account owned by the signed-in user |

### Transactions

| Method | Path | Access | Purpose |
| --- | --- | --- | --- |
| `POST` | `/api/transactions/create` | Authenticated | Transfer funds between accounts |
| `POST` | `/api/transactions/system/initial-funds` | System user | Transfer initial funds to an account |

Create a transfer with:

```json
{
  "fromAccount": "<source account ID>",
  "toAccount": "<destination account ID>",
  "amount": 100,
  "idempotencyKey": "<unique request key>"
}
```

Initial funding accepts:

```json
{
  "toAccount": "<destination account ID>",
  "amount": 100,
  "idempotencyKey": "<unique request key>"
}
```

The idempotency key must be unique per transaction. The initial-funds endpoint requires a user whose `systemUser` flag is enabled and an active account belonging to that user; provision system users and their accounts outside the public registration flow.

## Data model

- **User:** stores identity, a bcrypt-hashed password, and a system-user flag.
- **Account:** belongs to a user and has a status and currency. Its balance is derived from ledger entries.
- **Transaction:** records source and destination accounts, amount, status, and a unique idempotency key.
- **Ledger:** records immutable credit and debit entries associated with accounts and transactions.
- **Token blacklist:** stores logged-out tokens with automatic three-day expiry.

Transfers use MongoDB sessions to group transaction and ledger writes. Transaction statuses include `PENDING`, `COMPLETED`, `FAILED`, and `REVERSED`.

## Development notes

- The configured server port is currently `3000`.
- `npm test` is a placeholder; an automated test suite is not configured yet.
- Configure a MongoDB replica set or use a transaction-capable Atlas deployment for transfer operations.
- Email delivery depends on valid Gmail OAuth2 credentials. The application logs email transport and delivery errors.
