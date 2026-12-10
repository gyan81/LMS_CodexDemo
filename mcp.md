# Admissions dashboard with PostgreSQL MCP

## How the data reaches the charts

```text
React at /dashboard
  -> GET /api/dashboard/admissions via the Vite proxy
  -> Express starts the local MCP worker and discovers its tools with tools/list
  -> Express calls admissions_counts over standard input and output (stdio)
  -> The worker uses psql to read lms_dashboard.admissions_counts in PostgreSQL
  -> Express returns byCourse and byLocation to React
```

The shared footer still opens `/dashboard`. The previous API URL, `/api/dashboard/enrollments`, returns the same data. Both endpoints use the existing dashboard access rules. Each returned array contains `{ "name": "...", "count": 1 }` entries, ordered by count descending and then by name. Empty data produces two empty arrays.

An admission is a completed course registration. The view counts each normalized email once per normalized course. It trims and collapses whitespace in course and location labels, uses `Unknown` for blank labels, and uses the earliest registration ID to choose a location for a duplicate learner and course. Both charts come from the same query and their totals equal the number of admissions. [Dashboard specification](specs/dashboard.md)

The MCP worker exposes `admissions_counts` in dashboard mode. It takes no arguments and runs a fixed query. The dashboard login can read the aggregate view. The registration API uses its existing `PG*` connection to write registrations. The browser receives category names and counts, with database credentials kept in the backend environment. [MCP client documentation](https://ts.sdk.modelcontextprotocol.io/client) · [PostgreSQL view permissions](https://www.postgresql.org/docs/current/sql-createview.html)

## 1. Check the prerequisites

**PowerShell at the project root.** Check for Node.js 22.12 or later, npm, Python 3, and the PostgreSQL command-line client.

```powershell
node --version
npm --version
python --version
psql --version
```

**Expected** — Each command prints a version. If `psql` or `python` is missing from `PATH`, use the full executable path in commands and in the relevant settings below. PostgreSQL must be running. Create `lms_db` and run migration `001` first if the registration database is new. [Registration database setup](backend/README.md#1-create-the-database-and-run-the-migrations)

## 2. Create the view and reader login

**PowerShell at the project root.** Connect as a database administrator who can create a role, and apply migrations `002` and `003` in order. Skip any migration already applied. Adjust the host, port, database, or administrator username to match your setup.

```powershell
psql -h 127.0.0.1 -p 5432 -U postgres -d lms_db -v ON_ERROR_STOP=1 -f backend/migrations/002_create_admissions_dashboard.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d lms_db -v ON_ERROR_STOP=1 -f backend/migrations/003_rename_users_to_registration.sql
psql -h 127.0.0.1 -p 5432 -U postgres -d lms_db
```

**Expected** — Each migration finishes with `COMMIT`. The final command opens a `psql` prompt for `lms_db`.

**At the administrator's `psql` prompt.** Set a unique password for the dedicated `lms_dashboard_reader` login. Use that password in `MCP_PGPASSWORD` in the next step. Keep this login dedicated to the dashboard without granting it memberships in other roles.

```text
\password lms_dashboard_reader
\q
```

**Expected** — `psql` asks for the new password twice without displaying it, then returns to PowerShell after `\q`.

## 3. Configure and start the app

**PowerShell in `backend/`.** Create `.env` if needed. If it already exists, add the `MCP_*` entries from `.env.example` and keep your working registration settings.

```powershell
if (-not (Test-Path .env)) { Copy-Item .env.example .env }
```

**Expected** — `backend/.env` exists. Open it in your editor and fill in the real settings. The local file is ignored by Git.

| Backend setting | Value or purpose |
| --- | --- |
| `PORT` | Express port. Use `3001` with the included Vite proxy. |
| `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` | Existing registration database settings. Keep the registration role here. If registration already uses a `PGPASSFILE`, keep that setting and leave `PGPASSWORD` unset. |
| `MCP_PYTHON` | Python executable. Defaults to `python`. |
| `MCP_SERVER_SCRIPT` | Optional path to the MCP server. Defaults to the bundled `MCPDEMO/postgres_mcp_server.py`. Relative overrides resolve from the backend working directory. |
| `MCP_PSQL` | PostgreSQL client executable. Defaults to `psql`. |
| `MCP_TIMEOUT_MS` | Total time for MCP initialization, discovery, and the tool call. Defaults to `8000` milliseconds. Keep it below React's `10000` millisecond timeout so the API can return its timeout message first. |
| `MCP_PGHOST`, `MCP_PGPORT` | PostgreSQL host and port for the MCP worker. Default to `127.0.0.1` and `5432`. |
| `MCP_PGDATABASE` | The database registration writes to, typically `lms_db`. |
| `MCP_PGUSER`, `MCP_PGPASSWORD` | The dedicated reader login, `lms_dashboard_reader`, and the password from step 2. |

For Windows paths with spaces, put the value in quotes, for example `MCP_PSQL="C:/Program Files/PostgreSQL/19/bin/psql.exe"`.

**PowerShell in `backend/`.** Install the backend dependencies and leave Express running.

```powershell
npm ci
npm run dev
```

**Expected** — Express prints `Registration API listening at http://127.0.0.1:3001`. Express starts the MCP worker automatically when it receives a dashboard request.

**A second PowerShell window in `frontend/`.** Install the frontend dependencies and leave Vite running.

```powershell
npm ci
npm run dev
```

**Expected** — Vite prints a local URL, typically `http://localhost:5173/`. Open that URL and select **Course Enrollment Dashboard** in the footer. The page shows a course chart and a location chart, or **No course registrations yet** if the database is empty.

## 4. Verify the counts and reader access

**A spare PowerShell window, from any directory.** Request the API data and sum the two arrays.

```powershell
$counts = Invoke-RestMethod http://127.0.0.1:3001/api/dashboard/admissions
$counts | ConvertTo-Json -Depth 4
$courseTotal = ($counts.byCourse | Measure-Object -Property count -Sum).Sum
$locationTotal = ($counts.byLocation | Measure-Object -Property count -Sum).Sum
"Course total $([long]$courseTotal), location total $([long]$locationTotal)"
```

**Expected** — Both arrays contain only names and integer counts. The printed totals agree, including zero on an empty database. Each chart bar matches its corresponding entry in the API response.

**In the PostgreSQL Query Tool for `lms_db`, connected as the administrator.** Count the distinct registrations directly from PostgreSQL, then inspect the expected chart bars from the view.

```sql
SELECT count(DISTINCT (
  lower(btrim(email)),
  coalesce(nullif(btrim(regexp_replace(course, '[[:space:]]+', ' ', 'g')), ''), 'Unknown')
)) AS expected_total
FROM public.registration;

SELECT dimension, name, count
FROM lms_dashboard.admissions_counts
ORDER BY dimension, count DESC, name;
```

**Expected** — `expected_total` equals each API total. The second result matches the chart labels, order, and counts for both dimensions.

**A spare PowerShell window, from any directory.** Connect with the dashboard password and check the effective privileges.

```powershell
psql -h 127.0.0.1 -p 5432 -U lms_dashboard_reader -d lms_db -c "SELECT current_setting('transaction_read_only') AS read_only, has_table_privilege(current_user, 'lms_dashboard.admissions_counts', 'SELECT') AS can_read_totals, has_any_column_privilege(current_user, 'public.registration', 'SELECT') AS can_read_registrations, has_table_privilege(current_user, 'public.registration', 'INSERT, UPDATE, DELETE') AS can_write_registrations;"
```

**Expected** — `read_only` is `on`, `can_read_totals` is `t`, and both registration privileges are `f`. If a registration privilege is `t`, check for grants through `PUBLIC` or inherited roles before using the login.

## 5. Test an outage and recovery

**PowerShell in `backend/`.** Stop Express with `Ctrl+C`. Override the Python executable with a missing one and start Express again.

```powershell
$env:MCP_PYTHON = 'missing-admissions-mcp-python'
npm run dev
```

**Expected** — Express starts. Reload `/dashboard`. It announces that enrollment counts are temporarily unavailable and offers **Retry**. From a spare PowerShell window in any directory, check the HTTP response.

```powershell
curl.exe -i http://127.0.0.1:3001/api/dashboard/admissions
```

**Expected** — `503 Service Unavailable` and a short retry message.

**PowerShell in `backend/`.** Stop Express with `Ctrl+C` and remove the temporary override. Start it again.

```powershell
Remove-Item Env:MCP_PYTHON
npm run dev
```

**Expected** — Use `Tab` to reach **Retry** in the browser, then press `Enter`. Both charts load again, or the empty message appears if there are no registrations.

**A spare PowerShell window in `backend/`.** Run the automated API tests with a local MCP test worker.

```powershell
npm test
```

**Expected** — All tests pass. They cover the response format, both route names, an unavailable MCP server (`503`), recovery on the next request, and a stalled MCP tool (`504`).

## Troubleshooting

| What you see | What to check |
| --- | --- |
| `/api/dashboard/admissions` returns `404` while `/api/dashboard/enrollments` works | Restart the running Express process from `backend/` to load the new route and `.env` settings. |
| Express logs `Admissions MCP configuration failed.` | Confirm it loaded `backend/.env`, all three required MCP database values are filled in, and `MCP_TIMEOUT_MS` is a positive integer. Restart Express after editing `.env`. |
| Express logs `Admissions MCP connection failed.` | Verify `MCP_PYTHON` and the script path. Try the Python version check in the same terminal. |
| Express logs `Admissions MCP tool discovery failed.` | Point `MCP_SERVER_SCRIPT` at the bundled PostgreSQL MCP script or a compatible server that advertises `admissions_counts`. |
| Express logs `Admissions MCP tool call failed.` | Check that `psql` is available, the PostgreSQL service is running, migration `002` completed, and the reader login passes the privileges check. |
| The dashboard reports a timeout | Check PostgreSQL connectivity and query performance. Retry after the service responds. |

## Document chat with PDF MCP

The LMS backend uses Model Context Protocol (MCP) to call a service that reads PDF text and finds relevant passages. The bundled worker runs locally. The browser talks only to Express. [MCP client documentation](https://ts.sdk.modelcontextprotocol.io/client)

The floating Home page chatbot reads `LMSPRD.PDF` from the project root. It works for signed-out visitors. The existing account-protected PDF upload API remains available to authenticated clients.

### Set up the chatbot

From the project root, install the Python PDF reader.

```powershell
python -m pip install -r MCPDEMO/pdf-requirements.txt
```

From `backend/`, run `npm ci` and `npm run dev`. From `frontend/`, run `npm ci` and `npm run dev`. Use the existing PostgreSQL and sign-in settings in `backend/.env`. For a fresh setup, copy [the environment template](backend/.env.example) to `backend/.env` and follow [the sign-in setup](signin.md). The Home page chatbot needs no database migration.

### Configure the PDF and answer services

| Backend setting | Purpose |
| --- | --- |
| `PDF_MCP_PYTHON` | Python command or absolute path for the bundled worker. Defaults to `python`. Install the PDF requirements with the same interpreter. |
| `PDF_MCP_URL` and `PDF_MCP_TOKEN` | Optional Streamable HTTP endpoint for a compatible existing PDF MCP server and its optional bearer token. |
| `PDF_MCP_COMMAND` and `PDF_MCP_ARGS` | Optional command and JSON array of arguments for an existing MCP server that communicates through standard input and output. The URL takes priority. |
| `PDF_CHAT_MODEL_URL`, `PDF_CHAT_MODEL`, `PDF_CHAT_MODEL_API_KEY` | Optional OpenAI-compatible Chat Completions endpoint and model name. Set a key if the endpoint requires one. The model must support JSON object responses. |

With no model configured, the LMS uses local passage matching for direct lookups. With a model configured, Express sends the question and a short list of matching passages. The model selects exact quotes, and Express checks each quote and its page before displaying it. Text in a PDF is source material. Express keeps credentials in backend settings. [Chat Completions API reference](https://developers.openai.com/api/reference/resources/chat/subresources/completions/methods/create)

A compatible MCP server provides these two tools.

| Tool | Input | Output |
| --- | --- | --- |
| `extract_pdf` | `pdfBase64` containing the PDF bytes encoded as text | `{ "pages": ["page one text", "page two text"] }`, in physical page order. Keep empty entries for pages without searchable text. |
| `retrieve_passages` | The extracted `pages` array and a `question` | `{ "passages": [{ "page": 2, "text": "exact excerpt" }] }`. Return up to 12 passages of up to 760 characters each. For `Summarize this PDF.`, return representative passages from the document. An empty list means no match. |

Use a PDF MCP server you trust with the uploaded file. Use a model endpoint you trust with the excerpts. A scanned PDF needs OCR before upload. The local worker reads the text in a PDF and reports when it cannot find any.

### Test document chat

1. From `backend/`, run `npm run test:chat` against the migrated local database. It tests the local PDF worker, uses a local test model endpoint for the adapter, and rolls back test accounts.
2. Open the home page and select the robot icon in the bottom-right corner. Ask **What is this PDF for?** and confirm the overview cites **LMSPRD.PDF, page 1**.
3. Ask **Which courses are free?** Confirm **Web Development Foundations** and **LMSPRD.PDF, page 2**.
4. Ask **What is the cafeteria Wi-Fi password?** Expect **I couldn’t find that in the PDF.**

If the app says the PDF service is unavailable, check the Python path in `PDF_MCP_PYTHON` and install the requirements with that interpreter. If you configured an external MCP server, check that it exposes both tools above.
| React shows the error but Express logs nothing | Check that the Vite proxy can reach Express at `127.0.0.1:3001`. |
