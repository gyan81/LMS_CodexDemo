# Fieldwork LMS sign-in

## Setup

1. Apply [migration 004](backend/migrations/004_create_signin.sql) and [migration 005](backend/migrations/005_add_account_profile.sql) to `lms_db` after migrations 001–003. For an existing sign-in database, apply migration 005 only. Use the database owner or a role with the required schema permissions.
2. Use the existing `backend/.env` database settings. Start Express with `npm run dev` from `backend/`. Start Vite with `npm run dev` from `frontend/`. Vite forwards API requests to Express on port 3001.
3. From `backend/`, issue the first Admin invitation. Replace the sample address with the administrator’s email.

   ```powershell
   npm run invite -- admin@example.com admin
   ```

4. Share the code privately with the intended recipient. On the home page, open **SignIn** and then **New User → SignIn**. Enter **Name**, **Email**, **Password**, **User Type**, **Course**, and any **Remarks**. Use the email and user type from your invitation. Choose a password of 15 to 128 characters. Course selection is required for Students and optional for Faculty and Admin. Remarks are optional.
5. Select **Continue**, enter the invitation code, and select **Create account**. The code expires after 24 hours and can be used once. Use **Back to details** to edit the form before creating the account.
6. Return to the **Login Screen**, enter the account email and password, select the assigned **User Type**, and submit. Use **Sign out** from any role dashboard to end the session.

## Role workflows

| Role | Workflow |
| --- | --- |
| Student | The course chosen at signup appears in **My courses**. Open **Add Course** to save more courses. Open **See Assignment** to read assignments sent to this account. Each panel shows progress, an empty message, or a **Retry** action if the request fails. |
| Faculty | Enter a student’s active account email, a title, and instructions, then select **Send assignment**. The assignment appears on that student’s dashboard. |
| Admin | Create a Student, Faculty, or Admin invitation and share the code privately. Creating another invitation for the same email replaces the outstanding code. |

**Add Course** saves a personal course list. Existing `public.registration` rows capture course interest. Those learners can receive invitations at their existing email addresses.

## Data and access

- `lms_accounts` stores each account’s name, normalized email, password hash, invited role, selected course, and remarks. Accounts created before migration 005 can continue signing in with their existing credentials.
- `lms_account_invites` stores expiring invitation digests. The server checks the selected role against the invitation before creating the account. `lms_sessions` stores expiring session digests.
- `lms_course_options` supplies the course lists on the New User form and Student Dashboard. `lms_student_courses` saves one row per student and course, including the Student’s initial selection. `lms_assignments` links each assignment to the student and faculty accounts.
- Express verifies the stored account role on every protected request. It derives a student’s identity from the session cookie. Sessions expire after eight hours. In production, use `NODE_ENV=production` and serve the app and API over HTTPS on the same origin. [OWASP session guidance](https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html)
- The sign-in and invitation flows address the account access work in `LRN-01` and the form and feedback behavior in `UX-01`, `UX-02`, and `UX-03`. Password reset and automated invitation delivery are outside this implementation.

## Checks

Run `npm test` and `npm run test:signin` in `backend/`, then `npm run lint` and `npm run build` in `frontend/`. The sign-in integration test uses the migrated local PostgreSQL database and rolls back its test rows. To check the role flow manually, invite two Students and a Faculty user. Assign work to one Student, sign in as each Student, and confirm that the assignment appears only for the recipient. Confirm that the existing **Registration** and **Course Enrollment Dashboard** still open from the home page.
