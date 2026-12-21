# Affiliate Program — Implementation Plan

End-to-end architecture for the **Become an Affiliate** program across `main_website` (landing page, signup/KYC, affiliate dashboard, referral link gateway, automatic commission crediting on plan purchases) and `admin_ws` (application review + KYC document inspection + payout approvals), preserving strict `admin_ws` isolation (Rule 2) and SOLID module boundaries (Rule 3).

---

## Key Business & Security Rules Built Into This Design

1. **Footer & Public Program Page (`main_website`)**
   - Add **"Become an Affiliate"** under **Portals** in `CommonLanding/components/LandingFooter.jsx`, opening `/affiliate` (or `/affiliate-program`).
   - Page mirrors the structure of your reference screenshot tailored 100% to **AlignGrad**:
     - Top bar with AlignGrad logo + **Sign in** link (to the Affiliate Dashboard).
     - Hero banner (*"Recommend AlignGrad. Earn Commission Rewards."*) + **Sign up** CTA button.
     - Intro + 3-step cards (**1. Sign up**, **2. Recommend**, **3. Earn**).
     - Highlight/partner quote section.
     - 2-column **FAQ** section (*How does it work?*, *Who can join?*, *When do I earn commission?*, *How do withdrawals work?*).
     - Bottom CTA banner.
2. **KYC & Multi-File Application Form (Strict Privacy)**
   - Clicking **Sign up** opens the Affiliate Application & Account form collecting:
     - **Account & Contact:** Full Name, Email, Password (so the affiliate can log into their dashboard), Phone Number, Full Address.
     - **Bank Details:** Account Holder Name, Bank Account Number, IFSC Code, Bank Name, optional UPI ID.
     - **ID Proofs & Additional Documents:**
       - **PAN Card:** PAN Number + PAN document file (JPG/PNG/PDF).
       - **Aadhaar Card:** Last 4 digits (avoiding plaintext full 12-digit storage) + Aadhaar document file (JPG/PNG/PDF).
       - **Additional / Other Documents:** Multi-file dropzone allowing **1 or more extra supporting files** (e.g., cancelled cheque, college/organization ID, GST, portfolio proof) with add/remove controls before submit.
   - **Private Storage Rule:** Unlike public profile pictures, KYC files (`PAN`, `Aadhaar`, `Other`) are uploaded to a **private S3 prefix (`kyc-affiliates/<applicationId>/...`)** validated by `fileSignature.js` magic-byte checks and are **never publicly accessible** — `admin_ws` views them only via short-lived S3 presigned GET URLs generated on demand.
3. **Strict Approval Gate Before Dashboard Access**
   - Submitting creates the `Affiliate` record with `status = 'PENDING'` and emails confirmation.
   - Signing in at `/affiliate/login` while `PENDING` shows a clean **Application Under Review** status card (no referral link or dashboard yet); if `REJECTED`, shows the admin's reason and lets them update & resubmit.
   - Only after an admin clicks **Approve** in `admin_ws` is a unique `affiliateCode` activated and the full **Affiliate Dashboard** unlocked.
4. **Unique Affiliate Link → Dual Student & Recruiter Gateway**
   - Approved affiliates receive a unique URL: `${LANDING_URL}/join?aff=<affiliateCode>` (plus direct shortcuts if needed).
   - Opening `/join?aff=<code>` renders a clean dual-portal landing screen inviting the visitor to sign up or log in as either:
     - **Candidate (Student)** → forwards `?aff=<code>` directly to `${CANDIDATE_URL}/candidate/signup?aff=<code>` (and login toggle).
     - **Recruiter / Company** → forwards `?aff=<code>` directly to `${RECRUITER_URL}/recruiter/signup?aff=<code>`.
   - Forwarding `?aff=<code>` in the redirect URL guarantees attribution survives across subdomains (`aligngrad.com` → `career.*` / `hire.*`) where `localStorage` is isolated, and `localStorage` also stores it cleanly on the target portal until registration completes.
5. **Commission Only When a Referred User Buys a Plan**
   - When a Student or Recruiter registers using `?aff=<code>`, an immutable `AffiliateAttribution` row links that new `User` to the `Affiliate` (`status = 'REGISTERED'`, ₹0 earned yet).
   - **Commission trigger (`payment.controller.js`):** Inside the Razorpay payment verification transaction (`CREATED` → `PAID`), if the paying user has an `AffiliateAttribution` (and isn't the affiliate themselves):
     - Calculate commission as `Math.floor(transaction.amount * AFFILIATE_COMMISSION_PERCENT / 100)` on the **actual paid cash amount** (`transaction.amount` in paise — excluding coupons and wallet credits so you never pay commission on free discounts).
     - Atomically create an `AffiliateCommission` ledger entry and increment `Affiliate.availableBalancePaise` + `Affiliate.totalEarnedPaise`.
     - *(Configurable via `.env`: `AFFILIATE_COMMISSION_PERCENT=10`, `AFFILIATE_FIRST_PURCHASE_ONLY=true|false`, `AFFILIATE_MIN_WITHDRAWAL_PAISE=50000` [₹500].)*
6. **Two-Step Bank Withdrawal Workflow**
   - **Step 1 (Affiliate):** On the Affiliate Dashboard, once `availableBalancePaise >= AFFILIATE_MIN_WITHDRAWAL_PAISE`, the affiliate enters an amount and submits a withdrawal request (`bankSnapshot` locked from their verified bank details). An atomic SQL/Prisma conditional update debits `availableBalancePaise` immediately and creates an `AffiliateWithdrawal` row (`status = 'PENDING'`) so double-clicks can never overdraw.
   - **Step 2 (Admin in `admin_ws`):** Admin opens **Affiliate Program → Withdrawal Requests**, verifies the affiliate's bank account / IFSC / UPI ID and conversion history, transfers the funds via NEFT/IMPS/UPI, and clicks **Approve & Mark Paid** (entering bank UTR / transaction reference ID) — or **Reject** (entering reason, which atomically refunds `availableBalancePaise` back to the affiliate). Both actions send an email notification to the affiliate.

---

## Database Schema (`main_website/backend/prisma/schema.prisma`)

New Prisma migration (all money in integer **paise**):

1. **`Affiliate`**
   - `id`, `name`, `email` (`@unique`), `passwordHash`, `phone`, `address`
   - `affiliateCode` (`String? @unique` — populated on admin approval)
   - `status` (`"PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED"`, default `"PENDING"`)
   - `rejectionReason` (`String?`), `reviewedAt`, `reviewedByAdmin`
   - Bank fields: `bankAccountHolder`, `bankAccountNumber`, `bankIfsc`, `bankName`, `upiId?`
   - KYC fields: `panNumber`, `panDocKey`, `aadhaarLast4?`, `aadhaarDocKey`, `otherDocs` (`Json`, array of `{ fileName, fileKey, contentType, size }`)
   - Ledger balances: `availableBalancePaise` (`Int @default(0)`), `pendingWithdrawalPaise` (`Int @default(0)`), `totalEarnedPaise` (`Int @default(0)`), `totalWithdrawnPaise` (`Int @default(0)`)
   - `createdAt`, `updatedAt`
2. **`AffiliateAttribution`**
   - `id`, `affiliateId` (FK → `Affiliate`), `referredUserId` (`@unique`, FK → `User`), `referredRole` (`"STUDENT" | "RECRUITER"`), `createdAt`
   - Prevents a single user from being attributed to multiple affiliates.
3. **`AffiliateCommission`**
   - `id`, `affiliateId` (FK → `Affiliate`), `attributionId` (FK → `AffiliateAttribution`), `referredUserId`, `paymentTransactionId` (`@unique`), `planType`, `planAmountPaise`, `commissionPercent`, `commissionPaise`, `createdAt`
   - `@unique` on `paymentTransactionId` guarantees idempotency (a single order can never pay commission twice).
4. **`AffiliateWithdrawal`**
   - `id`, `affiliateId` (FK → `Affiliate`), `amountPaise`, `status` (`"PENDING" | "PAID" | "REJECTED"`), `bankSnapshot` (`Json`), `utrReference?`, `adminNote?`, `requestedAt`, `processedAt`

---

## Backend Changes (`main_website/backend`)

1. **Config & Storage**
   - `src/config/env.js`: read `AFFILIATE_COMMISSION_PERCENT` (default `10`), `AFFILIATE_MIN_WITHDRAWAL_PAISE` (default `50000`), `AFFILIATE_FIRST_PURCHASE_ONLY` (default `false`), `AFFILIATE_JWT_SECRET` (falls back to `JWT_SECRET` with `type: 'AFFILIATE'` claim so affiliate tokens are strictly isolated from Student/Recruiter routes).
   - `src/infrastructure/storage/s3/`: reuse S3 upload buffer + add short-lived `getSignedReadUrl(key, expiresInSeconds)` helper for private KYC documents.
2. **New Module: `src/modules/affiliates/`**
   - `affiliate.validator.js`: input validation for signup (`name`, `email`, `password`, `phone`, `address`, bank fields, `panNumber`, optional `aadhaarLast4`), login, KYC update/resubmit, and withdrawal requests.
   - `affiliate.middleware.js`: verifies `type === 'AFFILIATE'` JWT and ensures `req.affiliate` exists (completely isolated from `authMiddleware` so affiliates cannot access `/student/*` or `/recruiter/*`).
   - `affiliate.service.js`:
     - Unique code generator (`slug` + random suffix, collision-checked).
     - Multipart KYC validation (magic-byte check via `fileSignature.js`, upload to `kyc-affiliates/<id>/...`).
     - `recordAffiliateAttribution(tx, { newUserId, newUserEmail, newUserRole, affiliateCode })`.
     - `creditAffiliateCommissionIfEligible(tx, { userId, paymentTransactionId, planType, paidAmountPaise })`.
     - `requestWithdrawal(affiliateId, amountPaise)` using atomic `updateMany` balance check.
   - `affiliate.controller.js` & `affiliate.routes.js` mounted at `/api/affiliates`:
     - `POST /api/affiliates/apply` (multipart form: info + PAN + Aadhaar + up to 5 extra files)
     - `POST /api/affiliates/login`
     - `GET /api/affiliates/me` (dashboard stats, unique link, referred users with Free/Paid conversion status, commission ledger, withdrawal history)
     - `GET /api/affiliates/public/:code` (public validation for `/join?aff=<code>`: returns affiliate validity so invalid links fail gracefully)
     - `POST /api/affiliates/withdrawals` (create withdrawal request)
     - `GET /api/affiliates/me/document/:docKey` (signed URL preview for applicant's own submitted KYC files)
3. **Existing Module Hooks (Minimal Touch)**
   - `src/modules/auth/auth.controller.js` & `services/emailVerification.service.js`: accept optional `affiliateCode` alongside `referralCode` on signup, email PIN verification, and Google OAuth; call `recordAffiliateAttribution` inside the user creation transaction for both `STUDENT` and `RECRUITER`.
   - `src/modules/payments/payment.controller.js` (`verifyPayment`): inside the existing `CREATED` → `PAID` transaction, call `creditAffiliateCommissionIfEligible(tx, ...)`.

---

## Frontend Changes (`main_website/frontend`)

1. **Footer & Routing**
   - `src/features/CommonLanding/components/LandingFooter.jsx`: add **"Become an Affiliate"** link pointing to `/affiliate`.
   - `src/app/App.jsx`: add app-owned public routes `/affiliate`, `/affiliate/signup`, `/affiliate/login`, `/affiliate/dashboard`, and `/join` (preserving `?aff=` query parameters across subdomain redirects).
2. **New Feature Folder: `src/features/Affiliate/`**
   - `affiliateApi.js`: clean API client for `/affiliates/*` endpoints using a dedicated `affiliateToken` key in `localStorage` (separate from Student/Recruiter `token`).
   - `pages/AffiliateProgramPage.jsx`: full **Amazon-Associates-inspired landing page** customized for AlignGrad (Nav + Hero banner + Sign up CTA + 3-step cards + Partner highlight + 2-column FAQ + bottom CTA).
   - `pages/AffiliateApplyPage.jsx`: multi-section form (Personal Info, Address, Bank Details, PAN upload, Aadhaar upload, **+ Add More Files** multi-document dropzone with file list preview & remove buttons) + post-submit confirmation screen.
   - `pages/AffiliateAuthPage.jsx` & `pages/AffiliateDashboardPage.jsx`:
     - Pending / Rejected status view if not yet approved.
     - Approved Dashboard: KPI cards (Registered Users, Paid Conversions, Total Earned, Available Balance), **Unique Share Link** box with one-click copy, **Request Withdrawal** modal (`bankSnapshot`, min threshold check), **Conversions & Commissions Table** (showing Student/Recruiter badge, Free vs Paid status, commission earned), and **Withdrawal History Table** (Pending / Paid + UTR / Rejected reason).
   - `pages/AffiliateJoinGatewayPage.jsx` (`/join?aff=<code>`):
     - Clean dual-card page for visitors who open an affiliate's link:
       - **Join as Candidate (Student)** → Sign Up / Log In buttons forwarding `?aff=<code>` to Candidate portal.
       - **Join as Recruiter (Company)** → Register Company / Log In buttons forwarding `?aff=<code>` to Recruiter portal.
3. **Auth Integration (`src/features/Auth/` & `src/utils/`)**
   - `src/utils/affiliateStorage.js`: `captureAffiliateFromUrl()`, `getStoredAffiliateCode()`, `clearStoredAffiliateCode()`.
   - `src/features/Auth/hooks/useLandingAuth.js` & Google OAuth buttons (`CandidateAuth.jsx` / `RecruiterAuth.jsx`): include `affiliateCode: getStoredAffiliateCode()` in signup / OTP / Google auth requests for **both** `STUDENT` and `RECRUITER`.

---

## Standalone Admin Portal (`admin_ws`) — Completely Isolated

1. **Backend (`admin_ws/backend`)**
   - Add S3 presigned URL reader in `src/config/s3.js` (`getPresignedGetUrl(key, 300)` — 5-minute expiry) for viewing private KYC proofs.
   - Create `src/modules/affiliates/`:
     - `affiliate.validator.js`
     - `affiliate.email.js` (HTML-escaped approval, rejection, payout-approved with UTR, and payout-rejected emails via existing `config/mailer.js`)
     - `affiliate.controller.js` & `affiliate.routes.js` mounted at `/api/affiliates`:
       - `GET /api/affiliates` (filter by status `PENDING | APPROVED | REJECTED`, search, summary metrics)
       - `GET /api/affiliates/:id` (details + presigned URLs for PAN, Aadhaar, and `otherDocs` + recent commissions & withdrawals)
       - `PATCH /api/affiliates/:id/review` (`{ action: 'APPROVE' | 'REJECT', reason? }` — generates unique `affiliateCode` on approval + sends email)
       - `GET /api/affiliates/withdrawals` (list all withdrawal requests, filter `PENDING | PAID | REJECTED`)
       - `PATCH /api/affiliates/withdrawals/:withdrawalId` (`{ action: 'MARK_PAID' | 'REJECT', utrReference?, adminNote? }` — transactional status update + refunds `availableBalancePaise` on rejection + sends email)
2. **Frontend (`admin_ws/frontend`)**
   - `src/app/navigation.js` & `src/app/AdminShell.jsx`: add **"Affiliate program"** sidebar item under **Manage**.
   - `src/api/adminApi.js`: add affiliate & withdrawal admin API calls.
   - `src/features/affiliates/`:
     - `AffiliatesPage.jsx`: top KPIs + tabs (**Pending Applications**, **Approved Affiliates**, **Rejected**, **Withdrawal Requests**).
     - `AffiliateReviewDrawer.jsx`: full KYC review drawer showing personal info, address, bank details, secure inline **View/Download** buttons for PAN, Aadhaar & additional files, and **Approve / Reject** actions.
     - `WithdrawalReviewModal.jsx`: approve payout with mandatory UTR / transaction reference ID (or reject with reason to refund balance).

---

## Verification Plan

1. **Automated Unit & Integration Tests (`node --test`)**
   - `main_website/backend`: tests for `/api/affiliates/apply` validation & magic-byte checks, approval gate on `/me`, dual-role attribution, commission calculation on cash-only `PaymentTransaction` (`PAID`), idempotency on duplicate `verifyPayment`, self-referral guard, and atomic withdrawal balance deduction (preventing overdraft under concurrent calls).
   - `admin_ws/backend`: tests for application approval (`affiliateCode` uniqueness), rejection, withdrawal `MARK_PAID` + `REJECT` balance refund transaction.
2. **Build Verification**
   - `npm run build` in both `main_website/frontend` and `admin_ws/frontend`.
3. **Database & Docs**
   - Run `prisma migrate deploy` + `prisma generate` on `main_website/backend`.
   - Update `all_mds/MEMORY.md` with new schema tables, endpoints, `.env` variables, and `admin_ws` module/UI mappings.

---

## Quick Decisions to Confirm Before Building

1. **Commission rate & payout threshold defaults:** Start with **10%** commission on paid plans and **₹500** minimum withdrawal (both configurable in `.env`)?
2. **Repeat purchases:** Should the affiliate earn commission on **every** paid plan a referred student/recruiter buys, or **only their first** paid plan purchase?
3. **Bank payouts in `admin_ws`:** Manual NEFT/IMPS/UPI transfer followed by admin clicking **Approve & Mark Paid (with UTR)** works immediately without extra onboarding — does that fit your workflow, or do you have a live **RazorpayX** account you want integrated later?
