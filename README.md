🔍 ClariScope

Clarity Before Commitment.

<p align="center">
  <strong>AI-Powered Requirement Intelligence & Scope Management Platform</strong>
</p><p align="center">
  Transform client briefs into structured requirements, detect scope creep, track decisions, and maintain complete project clarity.
</p><p align="center">
  <a href="https://github.com/itsayshaibrahim2006/ClariScope">
    <img src="https://img.shields.io/badge/GitHub-Source%20Code-181717?style=for-the-badge&logo=github" />
  </a>
  <a href="https://clariscope-hackathon-demo.onrender.com/">
    <img src="https://img.shields.io/badge/Live%20Demo-Launch%20App-6366F1?style=for-the-badge&logo=render" />
  </a>
</p><p align="center">
  <img src="https://img.shields.io/badge/React-Vite-61DAFB?style=flat-square&logo=react&logoColor=black" />
  <img src="https://img.shields.io/badge/Node.js-Backend-339933?style=flat-square&logo=nodedotjs&logoColor=white" />
  <img src="https://img.shields.io/badge/Express.js-API-000000?style=flat-square&logo=express" />
  <img src="https://img.shields.io/badge/TiDB-Cloud-00A5A8?style=flat-square" />
  <img src="https://img.shields.io/badge/Groq-AI-orange?style=flat-square" />
  <img src="https://img.shields.io/badge/Deployment-Render-46E3B7?style=flat-square&logo=render&logoColor=black" />
</p>---

🌐 Project Links

Resource| Link
🚀 Live Application| "ClariScope Demo" (https://clariscope-hackathon-demo.onrender.com/)
💻 GitHub Repository| "itsayshaibrahim2006/ClariScope" (https://github.com/itsayshaibrahim2006/ClariScope)

---

💡 About ClariScope

Freelancers often receive unclear client briefs, experience constantly changing requirements, and struggle to maintain a record of what was originally agreed upon.

These challenges can result in misunderstandings, unexpected work, missed deadlines, and scope creep.

ClariScope is an AI-powered requirement intelligence and scope management platform designed to help freelancers understand client requirements, identify potential scope changes, document clarification decisions, and maintain a traceable project history.

It transforms unstructured client briefs into structured, editable, and evidence-backed project requirements.

🎯 Problem Statement

Freelancers frequently face challenges such as:

- Unclear or incomplete client requirements.
- Frequent changes in project expectations.
- Difficulty identifying scope creep.
- Lack of documented client approvals.
- Poor tracking of requirement changes and project decisions.
- Difficulty estimating project complexity, timelines, and resources.

Traditional project management tools help organize tasks, but freelancers also need a reliable way to understand, compare, and validate changing requirements.

🚀 Our Solution

ClariScope provides an AI-powered workspace that helps freelancers:

- Convert client briefs into structured requirements.
- Identify vague statements, assumptions, conflicts, and dependencies.
- Track original and updated requirements.
- Detect potential scope creep and requirement changes.
- Record client clarification and approval decisions.
- Generate downloadable project reports.

Our objective is to make project expectations transparent, traceable, and easier to manage.

---

✨ Key Features

🤖 1. AI-Powered Requirement Analysis

- Extracts and classifies project requirements.
- Identifies vague terms and ambiguous statements.
- Highlights assumptions, conflicts, dependencies, and risks.
- Provides sentence-level evidence for requirement traceability.
- Prioritizes clarification needs.

🔄 2. Intelligent Scope Creep Detection

- Compares original and updated requirements.
- Identifies added and modified requirements.
- Highlights potential scope expansion.
- Separates already client-approved changes from unapproved changes.
- Preserves the original requirement for reliable comparison.

📊 3. Requirement Versioning & Comparison

- Maintains requirement versions.
- Provides source-checked comparisons.
- Tracks changes without modifying the original requirement.
- Helps freelancers understand how project expectations evolve.

📝 4. Client Clarification & Decision Tracking

- Records clarification decisions.
- Supports approval and rejection with decision notes.
- Keeps client decisions documented.
- Does not automatically treat suggested changes as approved.

📁 5. Editable Project Briefs

- Generates structured project briefs.
- Allows users to edit and save briefs.
- Maintains project-related information and decisions.

📈 6. AI-Based Project Estimates

Provides indicative estimates for:

- Project complexity.
- Timeline.
- Cost.
- Resources.
- Testing requirements.

Generated estimates include rationale and confidence information. They are indicative estimates, not verified facts, quotations, or client commitments.

📥 7. Downloadable Client Reports

Generates Markdown reports containing:

- Project requirements.
- Supporting evidence.
- Scope changes.
- Client decisions.
- Risks and dependencies.
- Requirement versions.
- Saved comparison history.

🔐 8. Secure User Authentication

- Account registration and login.
- Password hashing using salted scrypt.
- Random session tokens stored as hashes.
- HttpOnly session cookies.
- Account-specific project and analysis records.

---

🛠️ Technology Stack

Component| Technology
Frontend| React.js
Frontend Build Tool| Vite
Backend| Node.js
Backend Framework| Express.js
Database| TiDB Cloud (MySQL-compatible)
AI Integration| Groq API
Authentication| Secure session-based authentication
Deployment| Render

---

🏗️ System Architecture

                  USER
                   |
                   v
           React + Vite Frontend
                   |
                   v
             Express REST API
                   |
          +--------+--------+
          |                 |
          v                 v
       Groq API          TiDB Cloud
          |                 |
          v                 v
    AI Requirement       Persistent
       Analysis            Storage
          |                 |
          +--------+--------+
                   |
                   v
          Structured Requirements
                   |
                   v
          Scope Change Detection
                   |
                   v
        Comparison & Decision Records
                   |
                   v
           Project Reports

---

⚙️ Installation & Local Setup

Follow these steps to run ClariScope locally.

Prerequisites

- Node.js and npm.
- MySQL-compatible database (local MySQL or TiDB Cloud).
- Groq API key.

1. Clone the Repository

git clone https://github.com/itsayshaibrahim2006/ClariScope.git
cd ClariScope

2. Configure the Database

Create a database named:

CREATE DATABASE clariscope;

Import "database.sql" only if you need to initialize a blank database.

The backend also applies additive, idempotent migrations at startup.

3. Configure Backend Environment

Create a file named "server/.env":

NODE_ENV=development
PORT=5000
FRONTEND_ORIGIN=http://localhost:5173

DB_HOST=your_database_host
DB_PORT=your_database_port
DB_USER=your_database_user
DB_PASSWORD=your_database_password
DB_NAME=clariscope

GROQ_API_KEY=your_groq_api_key

For TiDB Cloud, use the connection details supplied by your TiDB Cloud cluster.

For local MySQL, the default port is commonly "3306". TiDB Cloud connection settings may require TLS configuration.

4. Configure Frontend Environment

Create a root ".env" file:

VITE_API_BASE_URL=http://localhost:5000/api

5. Start the Backend

Open a terminal:

cd server
npm install
node server.js

6. Start the Frontend

Open another terminal in the project root:

npm install
npm run dev

7. Open the Application

Visit:

http://localhost:5173

Create an account, log in, and start creating project analyses.

---

☁️ Deployment – Render

ClariScope supports a single-service Render deployment where Express serves the production Vite frontend from the same origin.

Render Configuration

Root Directory:

.

Build Command:

npm ci --include=dev && npm --prefix server ci --omit=dev && npm run build

Start Command:

node server/server.js

Production Environment Variables

Configure the following through the Render dashboard:

NODE_ENV=production
FRONTEND_ORIGIN=https://clariscope-hackathon-demo.onrender.com

VITE_API_BASE_URL=/api

DB_HOST=your_tidb_host
DB_PORT=your_tidb_port
DB_USER=your_tidb_user
DB_PASSWORD=your_tidb_password
DB_NAME=clariscope

GROQ_API_KEY=your_groq_api_key

Configure the database TLS settings when required by your TiDB Cloud connection.

Important:

- Never commit API keys or database credentials.
- Set production environment variables through Render.
- Rebuild the frontend after changing Vite environment variables.
- Use HTTPS for production deployment.

---

🔒 Security & Data Protection

ClariScope incorporates the following security practices:

- Environment files and credentials are excluded from source control.
- Groq API credentials are accessed only by the backend.
- Passwords are stored as salted scrypt hashes.
- Session tokens are stored hashed in the database.
- Authentication uses HttpOnly cookies.
- User data is scoped to authenticated accounts.
- Provider errors are sanitized before being returned to the frontend.
- Production deployment uses HTTPS and Secure session cookies.

Existing legacy analyses without an owner remain preserved and are not exposed to newly registered accounts.

---

🧪 Validation & Testing

Frontend Production Build

Run from the repository root:

npm run build

Backend Tests

Run from the server directory:

npm test

Tests cover:

- Evidence validation.
- Scope classification.
- Approval and rejection states.
- Provider error handling.
- Password hashing.

To verify the configured Groq credential, submit a short synthetic analysis and comparison through the application.

---

🌟 Project Impact

ClariScope aims to improve how freelancers manage client expectations and project requirements.

It helps freelancers move beyond simply storing client briefs by providing a structured way to:

- Understand project expectations.
- Identify potential scope expansion.
- Maintain requirement history.
- Document client decisions.
- Improve project transparency.
- Reduce misunderstandings between freelancers and clients.

ClariScope brings clarity, accountability, and traceability to freelance project management.

---

🔮 Future Enhancements

Potential future improvements include:

- Advanced AI-powered requirement recommendations.
- Improved client collaboration workflows.
- Automated clarification suggestions.
- Enhanced project analytics and reporting.
- Integrations with freelance project management platforms.

---

👩‍💻 Project Information

Detail| Information
Project Name| ClariScope
Category| AI-Powered Software Solution
Target Users| Freelancers and Independent Project Professionals
Frontend| React + Vite
Backend| Node.js + Express
Database| TiDB Cloud
AI Integration| Groq API
Deployment| Render
Repository| "GitHub" (https://github.com/itsayshaibrahim2006/ClariScope)
Live Demo| "Open ClariScope" (https://clariscope-hackathon-demo.onrender.com/)

---

<p align="center">
  <strong>🔍 ClariScope — Clarity Before Commitment.</strong>
</p><p align="center">
  Built to make changing project requirements easier to understand, track, and manage.
</p>
