# ClariScope

ClariScope turns client briefs into traceable requirements, clarification decisions, scope-change history, and an editable project brief.

## Stack

- React and Vite frontend
- Express and Node.js backend
- MySQL persistence
- Groq API for structured requirement analysis and comparison

## Local setup

1. Install Node.js and MySQL. Create the `clariscope` database and import `database.sql` only if you need to initialize a blank database. The script is non-destructive; the backend also applies additive, idempotent migrations at startup.
2. Create `server/.env` with your local MySQL and Groq settings:

   ```text
   NODE_ENV=development
   PORT=5000
   FRONTEND_ORIGIN=http://localhost:5173
   DB_HOST=127.0.0.1
   DB_PORT=3306
   DB_USER=your_mysql_user
   DB_PASSWORD=your_mysql_password
   DB_NAME=clariscope
   GROQ_API_KEY=your_groq_api_key
   ```

3. Create a root `.env` containing `VITE_API_BASE_URL=http://localhost:5000/api`.
4. Start the backend in one terminal:

   ```powershell
   cd server
   npm install
   node server.js
   ```

5. Start the frontend in a second terminal:

   ```powershell
   npm install
   npm run dev
   ```

6. Open `http://localhost:5173`, create an account, and create analyses inside a project.

The backend creates new tables and adds nullable ownership/version columns without dropping existing data. Existing analyses that predate accounts remain in MySQL with no owner and are deliberately not exposed to newly registered accounts. To assign them to a verified first account, set `LEGACY_OWNER_EMAIL` to that account's email before it registers; otherwise they remain preserved and private to the legacy database.

## Security and production configuration

- Keep root `.env` and `server/.env` out of source control. The `.gitignore` excludes environment files; never commit credentials.
- The Groq key is read only by the backend. Passwords are stored as salted `scrypt` hashes; session tokens are random, stored hashed in MySQL, and sent in HttpOnly cookies.
- The backend reads `GROQ_API_KEY` from `server/.env` regardless of the shell's working directory. Missing keys, rejected credentials, rate limits, timeouts, and provider outages return actionable, sanitized errors; keys and raw provider error details are not sent to the browser.
- Set `FRONTEND_ORIGIN` to the exact deployed frontend origin. Set `NODE_ENV=production` to enable Secure session cookies, and serve the frontend and API over HTTPS.
- Configure production database credentials and `VITE_API_BASE_URL` through the deployment platform's secret/environment settings. Rebuild the frontend after changing Vite environment variables.
- Do not use the development MySQL dump as a production backup or migrate a populated database without taking a backup first.

## Single-service Render deployment

The Express server can serve the production Vite build from the same origin, avoiding cross-site session-cookie issues:

- Set the service root to the repository root.
- Build command: `npm ci --include=dev && npm --prefix server ci --omit=dev && npm run build`
- Start command: `node server/server.js`
- Set `VITE_API_BASE_URL=/api` while building and set `FRONTEND_ORIGIN` to the exact deployed app origin.
- Add `NODE_ENV=production`, the `DB_*` values, and `GROQ_API_KEY` in the host's environment settings. For a database that requires TLS, set `DB_SSL=true`; when the provider supplies a CA certificate, store it as `DB_SSL_CA`.

## Current feature flows

- Account registration/login, project creation/editing/archive, and account-scoped analysis APIs.
- AI extraction/classification, sentence-evidence traceability, vague-term signals, conflicts, assumptions, dependencies, risks, and clarification prioritisation.
- Persistent requirement versions and source-checked scope comparisons; the original requirement is immutable. Added and modified requirements are assessed for potential scope creep, while exact sentences the user marks as already client-approved are tracked as approved scope changes instead.
- AI-generated complexity, timeline, cost, resource, and testing estimates are shown with rationale and confidence. They are explicitly labelled estimates, not verified facts, quotes, or commitments.
- Comparison recommendations begin pending review. Recording approval or rejection requires a decision note; ClariScope never assumes client approval.
- Saved/editable briefs, client decision records, and a downloadable Markdown client report containing source evidence, decisions, risks, versions, and saved comparison history.
- Dashboard and history read from the authenticated user's MySQL records.

## Validation

Run the frontend production build with `npm run build` from the root. Run backend checks with `npm test` from `server`. Tests cover evidence validation, scope classification and approval state, provider error handling, and password hashing. To verify the configured Groq credential itself, submit a short synthetic analysis and comparison from the app; do not paste API keys into the frontend or logs.
