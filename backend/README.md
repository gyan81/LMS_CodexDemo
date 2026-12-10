# Run Fieldwork registration locally

Use Node.js 22.12 or later from a supported LTS line, PostgreSQL, and pgAdmin. Run `node --version` in both terminals before setup. The React app submits to the Express API through the Vite proxy. Each registration saves the learner’s name, email, course, and optional location in PostgreSQL.

## 1. Create the database and run the migrations

- For a new database, create `lms_db` in pgAdmin and open its **Query Tool**. As a database administrator, run migrations [001](migrations/001_create_users.sql) through [005](migrations/005_add_account_profile.sql) in order.
- For an existing database, run the pending migrations in order. Migration [003](migrations/003_rename_users_to_registration.sql) renames `public.users` to `public.registration` in place, preserving existing records, constraints, and the admissions view. Migration [004](migrations/004_create_signin.sql) adds the [sign-in and role dashboards](../signin.md).
- If `public.registration` is already present and all migrations have been applied, continue to **Configure and start Express**.

## 2. Configure and start Express

**`backend/.env`** — In a PowerShell terminal opened in `backend/`, create this file from the example if it does not already exist.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

Open `backend/.env` and set `PGUSER` and `PGPASSWORD` to the PostgreSQL role and password you use for `lms_db`. Update `PGHOST` or `PGPORT` if your PostgreSQL server uses different values. Keep the API on port 3001 for the included Vite proxy. The example contains placeholders, and Git ignores your local file. [Environment example](.env.example)

**`backend/package.json`** — Run both commands in the same `backend/` terminal and leave it open.

```powershell
npm ci
npm run dev
```

## 3. Start React

**`frontend/package.json`** — Open a second PowerShell terminal in `frontend/`.

```powershell
npm ci
npm run dev
```

Open the URL printed by Vite, typically `http://localhost:5173/`, and select **Registration** in the navigation.

## 4. Try registration and check the database

1. Enter a name, a test address such as `learner@example.com`, and choose a course. Location is optional and supports multiple lines.
2. Select **Submit**. The form displays **Registration saved.** after the API returns HTTP 201.
3. In pgAdmin, open **Query Tool** on `lms_db` and run the following query. Use the lowercase form of the email you entered.

Run this verification query in the `lms_db` Query Tool.

```sql
SELECT id, full_name, email, course, location
FROM public.registration
WHERE email = 'learner@example.com';
```

| Quick check | Expected result |
| --- | --- |
| Register again with the same email and different capitalization, even for a different course. | The API returns 409 and the form says the email is already registered. The SELECT still returns one row with the original course. |
| Enter an invalid email or omit the full name or course. | The form asks you to correct the field. An invalid direct API request returns 400. |

## Implementation files

| File | Purpose |
| --- | --- |
| [RegistrationForm.jsx](../frontend/src/features/forms/RegistrationForm.jsx) | Validates the form and submits the registration with Axios. |
| [vite.config.js](../frontend/vite.config.js) | Proxies `/api` to the local Express server. |
| [src/server.js](src/server.js) | Starts Express and handles invalid JSON and unexpected errors. |
| [src/routes/registration.js](src/routes/registration.js) | Handles `POST /api/registration` and the existing `POST /api/auth/register` alias. |
| [src/services/registration.js](src/services/registration.js) | Revalidates the input and normalizes the email. |
| [src/data/registration.js](src/data/registration.js) | Inserts into `public.registration` through the PostgreSQL pool with a parameterized query. |
| [migrations/003_rename_users_to_registration.sql](migrations/003_rename_users_to_registration.sql) | Renames the table and preserves the database constraint that prevents duplicate emails. |

The request uses `fullName`, `email`, `course`, and `location`. The form sends the selected course title. The API returns 201 when it saves the registration, 400 for invalid input, 409 for a duplicate email, and a generic 500 for unexpected errors.
