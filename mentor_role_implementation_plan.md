# Mentor Role & Student Mentorship System — Implementation Plan

## Overview
Introduce **Mentor** as a dedicated portal role in AlignGrad alongside **Student (`STUDENT`)** and **Recruiter (`RECRUITER`)**:
1. **Separate Mentor Auth & Onboarding** (`/mentor`, `/mentor/signup`, `/mentor/login`, `/reset-password?role=MENTOR`): Dedicated signup with **6-digit email OTP verification**, password sign-in, forgot/reset password, and a rich Mentor profile form collecting **Name, Email, Education, Profession & Organization, Years of Experience, Mentorship Topics & Approach, Certifications (+ upload/links & "+ Add more"), Skills, Languages, LinkedIn/Portfolio, Bio, and Mentee Capacity**.
2. **Mentor Dashboard & Notifications**: A dedicated logged-in workspace (`MentorLayout`) featuring KPI cards, an incoming **Student Mentorship Requests** queue (with each student's career goals, verified skills, and public verified profile link), **Active Mentees**, real-time + persistent **In-App & Email Notifications**, and Profile/Availability settings.
3. **Student Sidebar & Mentor Directory Widget (`/mentors`)**: A new **Mentors** sidebar item (plus a compact widget on Student Home) where students browse/filter all verified Mentor profiles, inspect complete mentor credentials (education, profession, experience, certifications), choose a mentor, and send a mentorship request—triggering both a database **Notification** and **Email alert** to the mentor.
4. **Admin Review Gate (`admin_ws`, isolated per Rule 2)**: Optional verification queue in `admin_ws` under **Manage → Mentors** so admins verify mentor credentials before mentors go live in the Student directory (configurable via `MENTOR_AUTO_APPROVE`).

---

## Key Architectural Decisions (Confirm Before Coding)

> [!IMPORTANT]
> Please confirm these 3 product choices when clicking **Proceed** (defaults shown first):
> 1. **Admin Approval Gate**: Require Admin approval (`PENDING` → `APPROVED` via `admin_ws`, with `.env` option `MENTOR_AUTO_APPROVE=false`) before a Mentor appears in the Student directory? *(Recommended to prevent fake profiles; Mentors can still sign in, build their profile, and view their status while pending.)*
> 2. **Mentor Account Isolation**: Store Mentors in `User` (`role: "MENTOR"`) + `MentorProfile` table — meaning one email belongs to one portal (`STUDENT`, `RECRUITER`, or `MENTOR`), cleanly reusing AlignGrad's Email OTP, Password Reset, and Socket.IO notification stack. *(Alternative: a completely separate `Mentor` table like `Affiliate` if someone needs to register as both Student and Mentor with the exact same email.)*
> 3. **Max Mentorship Requests / Active Mentors per Student**: Cap students at e.g. `3` simultaneous pending requests and `1`–`2` active mentors (or unlimited, editable via `.env`), and allow students with any profile completion—or only after completing their Student profile (`locked: !isComplete` like Jobs/Gigs)—to request mentors?

---

## Phase 1 — Database Schema & Environment Config (`main_website/backend`)

### 1.1 Prisma Models ([schema.prisma](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/prisma/schema.prisma))
Create migration `YYYYMMDDHHMMSS_mentor_role_and_mentorship`:
* **`User.role`**: Support `"MENTOR"` alongside `"STUDENT"` and `"RECRUITER"` (`regNo` prefix `"MEN001"`). Add relations `mentorProfile MentorProfile?`, `mentorshipRequestsSent MentorshipRequest[] @relation("StudentRequests")`, `mentorshipRequestsReceived MentorshipRequest[] @relation("MentorRequests")`, `notifications Notification[]`.
* **`MentorProfile`**:
  * `id`, `userId` (`@unique`), `name`, `phone`, `location`, `headline`, `avatarUrl`
  * **Profession & Experience**: `profession`, `organization`, `experienceYears Int @default(0)`
  * **Education** (`education Json @default("[]")`): `[{ degree, fieldOfStudy, institution, startYear, endYear }]`
  * **Mentorship Focus**: `mentorshipTopics String[]` (topics e.g. *Career Roadmap*, *Interview Prep*, *System Design*, *Data Science*), `mentorshipBio String`, `sessionFormat String @default("1:1 Online")`, `targetAudience String[]`, `maxMentees Int @default(5)`, `acceptingRequests Boolean @default(true)`
  * **Certifications** (`certifications Json @default("[]")`): `[{ title, issuer, year, credentialId, credentialUrl, attachmentUrl }]`
  * **Additional Details**: `skills String[]`, `languages String[]`, `linkedinUrl String?`, `portfolioUrl String?`
  * **Verification Gate**: `verificationStatus String @default("PENDING")` (`"PENDING" | "APPROVED" | "REJECTED"`), `verificationNote String?`, `reviewedAt DateTime?`, `reviewedByAdmin String?`
  * `createdAt`, `updatedAt`; index on `[verificationStatus, acceptingRequests]`
* **`MentorshipRequest`**:
  * `id`, `studentUserId`, `mentorUserId`, `topic String`, `message String` (student's goal & note)
  * `status String @default("PENDING")` (`"PENDING" | "ACCEPTED" | "DECLINED" | "WITHDRAWN" | "COMPLETED"`)
  * `mentorResponseNote String?` (welcome note, calendly/meeting instructions, or decline reason)
  * `respondedAt DateTime?`, `createdAt`, `updatedAt`
  * Index on `[mentorUserId, status, createdAt]` and `[studentUserId, status, createdAt]` (service enforces at most one active `PENDING`/`ACCEPTED` request per `(studentUserId, mentorUserId)` pair)
* **`Notification`** (reusable DB notification store — starts with Mentorship events):
  * `id`, `userId`, `type String` (`"MENTORSHIP_REQUESTED" | "MENTORSHIP_ACCEPTED" | "MENTORSHIP_DECLINED" | "MENTOR_VERIFIED"`), `title`, `body`, `metadata Json @default("{}")` (holds `requestId`, `studentUserId`, `mentorUserId`, `route`), `readAt DateTime?`, `createdAt`
  * Index on `[userId, readAt, createdAt]`
* Update offline mock database ([seed.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/infrastructure/database/mock/seed.js), [mockClient.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/infrastructure/database/mock/mockClient.js)) with `mentorProfiles`, `mentorshipRequests`, and `notifications`.

### 1.2 Environment Variables ([env.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/config/env.js))
* `MENTOR_PORTAL_URL` (optional; defaults to `CLIENT_URL` + `/mentor/login` fallback)
* `MENTOR_AUTO_APPROVE` (`false` by default — when `true`, OTP-verified mentors become `APPROVED` immediately)

---

## Phase 2 — Backend Mentor Auth, Profile, Mentorship & Notifications (`main_website/backend`)

### 2.1 Auth, Email OTP & Password Reset Reuse
* **[auth.validator.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/modules/auth/auth.validator.js)**: Extend `role` enum from `['STUDENT', 'RECRUITER']` to `['STUDENT', 'RECRUITER', 'MENTOR']` in `signupSchema`, `loginSchema`, `forgotPasswordSchema`, `verifyPinSchema`, `resendPinSchema`.
* **[emailVerification.service.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/modules/auth/services/emailVerification.service.js)**:
  * On `MENTOR` signup + 6-digit OTP verification (`verifyPin`), assign `regNo: MEN###`, provision a starter `MentorProfile` row (or save `onboardingData` sent during/after OTP verification) with `verificationStatus: env.MENTOR_AUTO_APPROVE ? 'APPROVED' : 'PENDING'`.
  * Allow `Mentor` signup payload to collect profile step fields or save them right after OTP verification via `PUT /api/mentor/profile`! (Collecting account + Email OTP first, OR capturing full profile details on signup and persisting them inside `verifyPin` / immediate onboarding step so failed OTP never orphans uploaded files.)
* **[auth.controller.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/modules/auth/auth.controller.js)**: Handle `role === 'MENTOR'` cleanly on `login`, `googleAuth`, and `forgotPassword`/`resetPassword`.
* **[emailTemplates.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/infrastructure/email/emailTemplates.js)**: Add `'Mentor Portal'` label in `resolvePortalLabel(role)` + create mentorship email builders:
  * `sendMentorRequestEmail`: notifies Mentor when a student sends a mentorship request (includes student name, career goal/topic, message snippet, and CTA to Mentor Dashboard).
  * `sendMentorshipDecisionEmail`: notifies Student when a Mentor accepts (with Mentor's welcome note) or declines.

### 2.2 New Domain Module `src/modules/mentors/` (Following Rule 3 SRP)
* `mentor.validator.js`: Zod schemas for updating full Mentor Profile (`name`, `profession`, `organization`, `experienceYears`, `headline`, `bio`, `phone`, `location`, `education[]`, `mentorshipTopics[]`, `mentorshipBio`, `sessionFormat`, `targetAudience[]`, `certifications[]`, `skills[]`, `languages[]`, `linkedinUrl`, `portfolioUrl`, `maxMentees`, `acceptingRequests`), creating a student `mentorshipRequest` (`mentorUserId`, `topic`, `message`), and responding (`ACCEPTED` | `DECLINED` | `COMPLETED`, `mentorResponseNote`).
* `mentor.service.js`:
  * **Mentor Portal side (`role === 'MENTOR'`)**:
    * `getMentorDashboard(mentorUserId)`: returns `{ profile, stats: { pendingCount, activeMenteesCount, completedCount, totalRequests, maxMentees }, requests, mentees, notifications, unreadNotificationsCount }`. Enriches each request with student's `Profile` (`name`, `username`, `college/education`, verified skills count + verified scores, declared `careerGoals`, `/u/<username>` public link status).
    * `updateMentorProfile(mentorUserId, data)`: validates and persists Education, Profession, Experience, Mentorship Topics, Certifications, Skills, Languages, Capacity.
    * `respondToMentorshipRequest(mentorUserId, requestId, { action, note })`: runs in `prisma.$transaction`: checks ownership, enforces `activeMenteesCount < maxMentees` on `ACCEPTED`, updates status, writes a Student `Notification` row, pushes real-time Socket.IO event if available, and sends decision email.
    * `markNotificationsRead(userId, notificationIds?)`: marks notifications read.
  * **Student Portal side (`role === 'STUDENT'`)**:
    * `listVerifiedMentors(studentUserId, { search, topic, minExperience, matchedOnly })`: queries `APPROVED` MentorProfiles (`acceptingRequests` indicated), computes optional match score against Student's `CareerGoal` / skills, and attaches each mentor's current relationship status with this student (`NONE` | `PENDING` | `ACCEPTED` | `DECLINED`).
    * `getVerifiedMentorDetail(studentUserId, mentorUserId)`: returns full mentor education, experience, certifications, mentorship topics, bio, capacity, and student's existing request status.
    * `createMentorshipRequest(studentUserId, { mentorUserId, topic, message })`: atomically creates `MentorshipRequest` (`PENDING`), creates Mentor `Notification` (`"New mentorship request from <Student>"`), emits live notification over Socket.IO, and dispatches `sendMentorRequestEmail`.
    * `listStudentMentorships(studentUserId)`: returns the student's active mentors & sent requests (`PENDING`, `ACCEPTED`, `DECLINED`, `WITHDRAWN`), plus unread notifications.
    * `withdrawMentorshipRequest(studentUserId, requestId)`: lets student cancel a `PENDING` request.
* `mentor.controller.js` & `mentor.routes.js`: Mounted under `/api/mentor` (and `/api/student/mentors` or unified `/api/mentors`) in [routes/index.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/backend/src/routes/index.js).
* Certificate / Avatar uploads: Reuse existing S3 presigned upload / upload middleware (`uploadConfig`) cleanly with `'mentor-cert'` / `'mentor-avatar'` scoped folders.

---

## Phase 3 — Frontend Mentor Auth, Onboarding & Dashboard (`main_website/frontend`)

### 3.1 Separate Mentor Auth & Profile Creation Flow
* **Routes ([App.jsx](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/frontend/src/app/App.jsx))**:
  * Add `/mentor`, `/mentor/signup`, `/mentor/login` (public routes) and route authenticated `user.role === 'MENTOR'` to `<MentorLayout />` (`tabRoutes.js` entries for `MENTOR`: `/` Dashboard, `/requests` Requests, `/mentees` My Mentees, `/profile` Mentor Profile & Credentials, `/support` Help & support).
  * Update [LandingFooter.jsx](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/frontend/src/features/CommonLanding/components/LandingFooter.jsx) (under Portals) with **Mentor Portal / Become a Mentor** link + [ResetPasswordPage.jsx](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/frontend/src/features/Auth/pages/ResetPasswordPage.jsx) for `role === 'MENTOR'`.
* **`src/features/Mentor/pages/MentorAuthPage.jsx`**:
  * Dedicated **Sign In** and **Create Mentor Account** view styled consistently with AlignGrad's landing auth experience:
    * **Sign In**: Email, Password, **Forgot password?** (reusing `ForgotPasswordModal` with `role="MENTOR"`), role check refusing Candidate/Recruiter logins.
    * **Create Mentor Account (2-step verified flow)**:
      1. Account + **6-digit Email OTP verification** (reusing `VerificationPinModal` with `role="MENTOR"`), plus Name & Password.
      2. Structured Profile & Credentials form (either Step 2 of signup or mandatory first screen inside `MentorLayout` if incomplete, saving directly via `PUT /api/mentor/profile`):
         * **Personal & Headline**: Headline, Phone, City, LinkedIn, Portfolio/GitHub
         * **Profession & Experience**: Profession/Title, Organization/Company, Total Years of Experience
         * **Education (`+ Add education`)**: Degree, Field of Study, Institute, Years
         * **Mentorship Details**: Mentorship Topics (multi-select chips + custom), Mentorship Approach / Bio, Session Format, Target Audience, Max Mentees capacity
         * **Certifications (`+ Add certification`)**: Title, Issuer, Year, Credential URL / Upload proof
         * **Skills & Languages**: Core skills tags, Languages spoken

### 3.2 Dedicated `<MentorLayout />` & Dashboard (`src/features/Mentor/`)
* **Sidebar (`MentorLayout.jsx`)**: Dashboard (`/`), Requests (`/requests`, with live Pending count badge), My Mentees (`/mentees`), Mentor Profile (`/profile`), Help & Support (`/support`), ThemeToggle, Mentor ID pill, and Sign out.
* **Header Notification Bell (`MentorNotificationBell.jsx`)**: Shows unread notifications dropdown (`"<Student> requested mentorship on System Design"` + timestamp + Mark as read) updated on load, focus/refresh, and Socket.IO push!
* **Mentor Dashboard Overview**:
  * **Verification Banner**: Shows `Pending Admin Approval` / `Verified Mentor` / `Needs Attention (Rejection Note)` status cleanly.
  * **4 KPI Cards**: Pending Requests, Active Mentees (`open slots left`), Accepted Total, Profile Status / Accepting Requests switch.
  * **Recent Incoming Requests Panel**: Shows student name, degree/branch, career goal badges, top **AlignGrad Verified Skills** (with verified test ratings), student's request message, `/u/<username>` public profile link button, and **Accept** / **Decline** action modal (where Mentor can include a welcome message / scheduling link like Meet/Calendly or a polite decline note).
  * **My Mentees List**: Active students being mentored, showing their goal, verified skills, and mentor notes.

---

## Phase 4 — Student Portal: New Sidebar Tab + Mentor Directory Widget (`main_website/frontend`)

### 4.1 Navigation & Sidebar ([tabRoutes.js](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/frontend/src/app/tabRoutes.js), [StudentLayout.jsx](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/frontend/src/features/Student/pages/StudentLayout.jsx))
* Add `mentors: '/mentors'` under `TAB_PATHS.STUDENT` in `tabRoutes.js`.
* Add **Find Mentors** (with `Users` / `UserCheck` icon and accepted-mentors badge) to Student sidebar in `StudentLayout.jsx` (and lazy-load `features/Student/mentors/MentorsPage.jsx`).
* Add a compact **Find a Mentor Widget** on [CandidateHome.jsx](file:///c:/Users/prana/OneDrive/Desktop/a_g/main_website/frontend/src/features/Student/home/CandidateHome.jsx) showing 2–3 recommended verified mentors and a CTA button jumping straight to `/mentors`.

### 4.2 Student Mentors Directory & Request Workflow (`src/features/Student/mentors/`)
* **`MentorsPage.jsx`**:
  * Two tabs: **Explore Mentors** & **My Mentors & Requests** (shows status pills: `Pending`, `Accepted (Active Mentor)`, `Declined`, plus mentor's welcome note / email / LinkedIn once accepted!).
  * **Filters**: Search bar (name, profession, company, certification, skill), Mentorship Topic filter pills, Minimum Experience selector, and **"Matches my Career Goal"** filter toggle.
  * **Mentor Card Grid**: Clean cards showing photo/initials, Verified Mentor badge, Name, Profession & Company, `X yrs experience`, Education summary, Mentorship Topics, Top Skills, Certifications count, and **"View Profile"** / **"Make Mentor / Request"** button (or live `"Request Sent"` / `"Your Mentor"` state).
* **`MentorProfileDrawer.jsx` & `MentorshipRequestModal.jsx`**:
  * Clicking a Mentor opens their complete public profile: full Education history, Profession & Experience, Certifications (with clickable credential links/certificates), Mentorship Topics & Approach, Languages, LinkedIn, and live capacity (`e.g. 2/5 slots available`).
  * Clicking **"Request as My Mentor"** opens a concise modal where the student selects a **Primary Focus Topic** (e.g., their active Career Goal) and writes a **Goal / Message to the Mentor**, then submits (`POST /api/mentors/requests`) — triggering the Mentor's notification & email immediately!

---

## Phase 5 — Standalone Admin Portal Verification (`admin_ws`, Isolated per Rule 2)

> Strictly zero imports from `main_website/` — communicates only through shared PostgreSQL tables (`"MentorProfile"`, `"User"`, `"MentorshipRequest"`) and `admin_ws` mailer/env.

* **`admin_ws/backend/src/modules/mentors/`**:
  * `mentor.{validator, email, controller, routes, index}.js` mounted at `/api/mentors` in `app.js`:
  * List Mentors with status tabs (`PENDING`, `APPROVED`, `REJECTED`, `ALL`), inspect full education, profession, certifications, experience, and Approve / Reject (recording `reviewedAt`, `reviewedByAdmin`, writing a `Notification` row, and emailing the mentor via `admin_ws/backend/src/config/mailer.js`).
* **`admin_ws/frontend`**:
  * Add **Mentors** sidebar item under **Manage** (`navigation.js`, `AdminShell.jsx`, `adminApi.js`) + `features/mentors/{MentorsPage, MentorReviewDrawer}.jsx` using existing UI primitives (`DataTable`, `Drawer`, `DetailList`, `Notice`, `Pill`, `Tabs`, `Pager`).

---

## Verification & Rollout Plan
1. **Database**: Generate and apply Prisma migration on PostgreSQL (`npm run prisma -- migrate deploy`) and regenerate Prisma Client (`npm run prisma -- generate`).
2. **Backend Tests**: Add unit & integration tests against the mock DB in `main_website/backend/tests/mentors/mentor.test.js` (Mentor OTP signup, profile validation, Student discovery & filter, Request creation + Notification + Email trigger, Capacity check & Accept/Decline flow, Role isolation guards) and `admin_ws/backend/src/modules/mentors/mentor.controller.test.js`.
3. **Frontend Builds & Tests**: Verify `main_website/frontend` (`npm run build`), `admin_ws/frontend` (`npm test` + `npm run build`), and both backends (`npm test`) pass with `0` failures.
4. **Documentation**: Update [MEMORY.md](file:///c:/Users/prana/OneDrive/Desktop/a_g/all_mds/MEMORY.md) with all new Prisma tables, `.env` vars, `main_website` Mentor routes/components, Student `/mentors` tab, and `admin_ws` Mentors section per Rule 1.
