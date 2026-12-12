# Pathway Relay

A focused referral-delivery reliability demo built with NestJS, Prisma, PostgreSQL, and React.

## Problem

A partner may persist a referral successfully while the sender's HTTP response is lost. A blind retry can create duplicate partner receipts, but never retrying can leave a referral unconfirmed.

The demo proves that two delivery attempts can produce exactly one partner receipt.

## Architecture

- React + Vite + TypeScript frontend
- NestJS API
- Prisma ORM
- PostgreSQL
- Mock partner receipts stored in the same database as sender data

## Data model

- `Referral`: synthetic patient reference and delivery status
- `DeliveryAttempt`: audit record for each send attempt
- `PartnerReceipt`: partner-side persisted receipt

Database unique constraints exist on:

- `(partnerId, idempotencyKey)`
- `(partnerId, referralId)`

The stable key format is `referral-<referralId>`. It never changes across retries.

## How idempotency works

- Every delivery attempt uses the referral's stable key: `referral-<referralId>`.
- The mock partner checks for an existing `(partnerId, idempotencyKey)` or `(partnerId, referralId)` receipt.
- If no receipt exists, it inserts one and commits before the sender decides whether to simulate a lost response.
- Database unique constraints on both key combinations prevent a second receipt.
- Concurrent insert races are handled by catching Prisma `P2002` and returning the existing receipt as `already_received`.
- A timeout means the sender did not receive confirmation; it does not mean the partner failed to receive the referral.

## Run locally

From the repository root:

```powershell
docker compose up -d postgres
```

Start the backend:

```powershell
cd backend
copy .env.example .env
npm install
npx prisma generate
npx prisma migrate deploy
npm run start:dev
```

Start the frontend in another terminal:

```powershell
cd frontend
npm install
npm run dev
```

Open `http://localhost:5173`.

## Demo

1. Create a referral.
2. Click **Send — simulate lost response**.
3. Observe attempt 1 as `TIMED_OUT`.
4. Click **Retry**.
5. Observe attempt 2 as `CONFIRMED`.
6. Confirm the partner receipt count remains `1`.

The partner commits the receipt before the first response is deliberately lost. The sender therefore records a timeout, not proof that delivery failed.

## API

- `POST /referrals`
- `GET /referrals`
- `GET /referrals/:id`
- `POST /referrals/:id/deliver`
- `GET /partners/demo/receipts`

Delivery request:

```json
{ "simulateLostResponse": true }
```

## Verification

The critical assertion is:

```text
attemptCount = 2
partnerReceiptCount = 1
```

Automated verification covers:

- The first delivery and simulated lost response produce a `TIMED_OUT` attempt.
- The retry creates a second attempt and reuses the existing partner receipt.
- Concurrent deliveries cannot create duplicate partner receipts.
- The database unique constraints retain exactly one receipt.

Test commands:

```powershell
cd backend
npm test
npm run test:e2e
npm run build
npm run lint
```

Verified results:

```text
Unit tests: 1 passed
E2E tests: 2 passed
Backend build: passed
Backend lint: passed
```

## 45-60 second demo script

"This is Pathway Relay, a small prototype for reliable referral delivery. I create a referral and send it to a mock clinic. The clinic saves it, but I simulate the response getting lost. From the sender's side, the attempt times out, so I retry with the same idempotency key. The partner recognizes the referral and doesn't create a second receipt. You can see two delivery attempts but only one partner receipt. The key idea is that a timeout doesn't prove the partner failed to receive the request, so retries need idempotency and database-level uniqueness."

## Limitations

- Synthetic references only
- Mock partner, not a real clinic or EHR
- Sender and partner share one local database for demonstration
- No authentication, clinical decisions, queues, or real healthcare data
- Not a claim of HIPAA compliance or production readiness
