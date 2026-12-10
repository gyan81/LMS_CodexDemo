# Learning Management System Project Scope

This scope is based on the [LMS Product Requirements Document v1.0](LMSPRD.PDF), a draft for review.

## Launch objective

Deliver a responsive web platform where learners can discover, enroll in, and complete self-paced courses. The launch serves a single course provider and supports free enrollment and one-time purchases in INR. Administrators can manage course content and prices and look up payment and enrollment records to help learners.

| User | Launch journey |
| --- | --- |
| Visitor | Browse published courses, compare prices and curricula, and create an account to enroll. |
| Learner | Enroll for free or buy a course, complete lessons, and resume across devices from My Learning. |
| Administrator | Create, edit, publish, and unpublish courses, update prices, and investigate payment and enrollment issues. |

## In scope

### Catalog and discovery

- **CAT-01 · Browse and search.** List published courses with title, level, duration, and price visible before sign-in. Search titles and descriptions. Filter by level and free or paid status, with an option to clear filters from the no-results state.
- **CAT-02 · Course details.** Show the overview, learning outcomes, prerequisites, curriculum, duration, and current price. Show **Enroll for free**, **Buy course**, or **Continue learning** based on the price and the signed-in learner’s enrollment status.
- **CAT-03 · Enrollment entry.** Prompt visitors who select an enrollment action to sign in or register. Return them to the selected course with its current price and next action.

### Accounts and learning

- **LRN-01 · Account access.** Support email registration and verification, sign-in, sign-out, and password reset. Reset links expire and are single-use. Enrollment requires a verified account.
- **LRN-02 · My Learning.** Show each active enrollment with the course title, percentage complete, and a resume action. Resume opens the last opened lesson or the first lesson for a new learner in that course.
- **LRN-03 · Lesson access.** Require an active enrollment to access protected lessons. Let enrolled learners open and navigate video and text lessons in curriculum order. Caption prerecorded instructional videos.
- **LRN-04 · Progress.** Save completed lessons and the last opened lesson across sessions and devices. Calculate progress as completed required lessons divided by total required lessons. Mark the course complete at 100% and count repeated completion requests only once.

### Checkout and enrollment

- **PAY-01 · Free enrollment.** Create an active enrollment when a verified learner enrolls in a published free course. Repeated requests return the same enrollment. The first lesson is available immediately.
- **PAY-02 · Paid checkout.** Show the course, currency, and final total before confirmation. The backend calculates the total and stores it on the order. Reuse an open order for repeated checkout requests from the same learner for the same course. If the total changes before order creation, show the new amount and require confirmation again. Use provider-hosted checkout.
- **PAY-03 · Payment verification.** Authenticate provider events and match each payment to the order, amount, and currency before granting access. Record payment and grant enrollment in a single transaction. Retried and out-of-order events must preserve a single enrollment and a valid state.
- **PAY-04 · Payment recovery.** Show pending status until payment verification completes. Show the result for failed or canceled payments and allow retry. Reconcile unresolved payments with the provider before initiating another payment for the same course.
- **PAY-05 · Refund reconciliation.** Support initiates approved refunds in the provider dashboard. After verification of a full refund, record it and revoke access tied to that purchase while preserving order history and lesson progress.

Track pending, paid, failed, canceled, and refunded orders. Retain the charged amount and currency through catalog price changes. Enforce one enrollment record per learner and course. A verified purchase after revocation reactivates that record and restores prior progress.

### Administration

- **ADM-01 · Course management.** Create and edit course details, INR prices, and ordered lessons. A course can be published once its required catalog fields are complete and it has at least one available required lesson.
- **ADM-02 · Catalog visibility.** Unpublish a course to remove it from discovery and close new enrollment while preserving access for active learners. Limit published curriculum edits to content corrections that preserve lesson IDs and completion rules.
- **ADM-03 · Support lookup and audit.** Find orders and enrollments by learner email or order ID. Show the course, amount, enrollment status, provider reference, and payment status. Record who made each administrative course change and when.

## Deferred from launch

Live classes, subscriptions, certificates, graded assessments, native mobile apps, and an instructor marketplace.

## Proposed launch catalog

Course names, levels, durations, and prices are planning assumptions.

| Course | Level | Duration | Price (INR) |
| --- | --- | --- | ---: |
| Web Development Foundations | Beginner | 4 hours | Free |
| JavaScript Essentials | Beginner | 8 hours | ₹1,499 |
| React Fundamentals | Beginner | 10 hours | ₹1,999 |
| REST APIs with Node.js & Express | Intermediate | 12 hours | ₹2,499 |
| SQL for Application Developers | Beginner | 7 hours | ₹1,299 |
| Full-Stack Capstone with React & Node.js | Intermediate | 18 hours | ₹3,999 |

## Design and technical requirements

- **UX-01 · Responsive layouts.** Verify critical flows at 320, 390, 768, and 1440 CSS pixels in Chrome, Safari, Firefox, and Edge where supported. Use a single-column catalog on narrow screens, make prices and enrollment actions easy to find, and prevent page-wide horizontal scrolling.
- **UX-02 · Interface and feedback.** Use consistent typography, spacing, navigation, and component states. Provide loading, empty, error, and success states in the catalog, checkout, and My Learning. Use readable forms with field-level validation and a clear recovery action.
- **UX-03 · Accessibility.** Target WCAG 2.2 AA for launch journeys. Verify keyboard operation, visible focus, form labels and errors, readable contrast, captions, and screen-reader announcements for key status changes.
- **Frontend.** Use React for the catalog, course details, account flows, My Learning, lesson player, and admin workspace.
- **Backend and storage.** Use Node.js with Express and a REST API for accounts, catalog, orders, enrollments, and progress. Use a relational database, with PostgreSQL proposed, and private media storage with time-limited lesson video URLs.
- **Security.** Authorize every protected request on the server. Use HTTPS, password hashing, secure sessions, input validation, and rate limits on sign-in and password reset. Keep raw card details within provider-hosted checkout.
- **Performance and operations.** Target a mobile 75th-percentile Largest Contentful Paint of 2.5 seconds or less on catalog and course pages. Use staged deployments, monitor API errors and payment verification failures, and verify a database restore before launch.

## Launch decisions and dependencies

| Owner | Decision or dependency |
| --- | --- |
| Product and Finance | Approve the final catalog, prices, tax display, refund policy, and course access terms. |
| Engineering | Confirm payment, email, and media providers and assign operational owners. The payment provider must support hosted INR checkout, signed payment events, payment status lookup, and refund events. |

## Delivery milestones and acceptance

| Milestone | Exit criteria |
| --- | --- |
| 1. Catalog and accounts | An administrator publishes a test course from the admin workspace. A visitor can find it, compare course details, and create and verify an account. |
| 2. Learning and payments | Complete free and paid enrollments in staging. Verify lesson access, cross-device progress, payment retries, duplicate and out-of-order events, and refund handling. |
| 3. Launch readiness | Learner and administrator journeys pass acceptance testing and the catalog is ready to publish. Approve content and prices, validate captions and responsive journeys, verify the database restore, and close launch-blocking defects. Product, Engineering, and QA approve release. |

## Proposed first-30-day success metrics

| Metric | Definition | Target |
| --- | --- | ---: |
| Enrollment conversion | Unique catalog visitors who enroll in any course divided by all unique catalog visitors. | ≥ 5% |
| Paid checkout completion | Eligible paid checkout attempts with verified payment divided by paid checkout attempts started. Count each order once and exclude test orders. | ≥ 70% |
| Learner activation | New enrollees who start a lesson within seven days divided by new enrollees with a full seven-day observation window. | ≥ 50% |

Track catalog visits, checkout starts, verified payments, enrollments, lesson starts, and course completions. Review the proposed targets after the first 30 days of production data.
