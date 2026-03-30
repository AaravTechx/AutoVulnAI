# AutoVuln-AI
### AI-Powered Bug Bounty Automation & Security Assessment Platform

AutoVuln-AI is an intelligent cybersecurity automation platform engineered to streamline modern bug bounty and web application security workflows.

Developed as a **Final Year Engineering Project in AI/ML, Network Security, and System Automation**, the platform combines **automated reconnaissance, vulnerability detection, AI-assisted severity prediction, false-positive reduction, and one-click professional report generation** into a unified full-stack SaaS-ready architecture.

Unlike conventional rule-based scanners, AutoVuln-AI is designed to emulate the workflow of a real security researcher by combining modular scan orchestration with AI-driven analysis pipelines for smarter decision-making and faster vulnerability triage.

The system is built using **React, Node.js, TypeScript, and Supabase PostgreSQL**, enabling secure authentication, cloud-native persistence, historical scan analytics, and future enterprise scalability.

---

## 🚀 Key Features

### 🔍 Automated Reconnaissance Engine
- target surface discovery
- endpoint and route enumeration
- subdomain discovery workflow
- hidden asset mapping
- scan target fingerprinting

### 🛡️ Vulnerability Detection Modules
- Cross-Site Scripting (XSS)
- SQL Injection (SQLi)
- IDOR detection workflow
- insecure header analysis
- misconfiguration discovery
- exposed API and JS secret detection
- authentication weakness checks

### 🤖 AI Intelligence Layer
- AI-assisted severity prediction
- risk scoring and prioritization
- false-positive reduction pipeline
- NLP-assisted JavaScript endpoint analysis
- hidden sensitive token pattern recognition
- remediation suggestion generation

### 📑 Professional Report Automation
- one-click bug bounty style reporting
- PoC evidence formatting
- remediation recommendations
- severity summary tables
- executive report generation
- future PDF export pipeline support

### 📊 Dashboard & Analytics
- real-time scan lifecycle tracking
- historical vulnerability trends
- severity distribution insights
- per-target scan history
- researcher and admin dashboards
- report management workspace

---

## 🏗️ System Architecture

The platform follows a modular **Frontend → API → Scan Engine → AI Layer → Supabase** architecture.

### Frontend Layer
Designed for fast scan execution workflows and clean security analytics dashboards.

- **Framework:** React 19 + TypeScript
- **Bundler:** Vite
- **Styling:** Tailwind CSS
- **Routing:** React Router 7
- **Animation:** Framer Motion
- **State:** React Hooks + Context API
- **UI Modules:** scan control, findings explorer, reporting dashboard

---

### Backend API Layer
Provides orchestration for authentication, scan jobs, vulnerability processing, and reporting pipelines.

- **Runtime:** Node.js
- **Framework:** Express.js
- **Language:** TypeScript
- **Validation:** Zod
- **Authentication:** JWT + Supabase Auth
- **Password Security:** bcryptjs
- **Logging:** structured logger middleware
- **Error Handling:** centralized global exception middleware
- **Security:** CORS, schema validation, sanitized API boundaries

---

### Scanning Engine
The scanning layer is intentionally modular for future expansion.

Current workflow includes:
- recon orchestration
- vulnerability module chaining
- endpoint validation
- response inspection
- result normalization
- evidence collection

Future-ready modules:
- multi-target distributed scanning
- async worker queues
- adaptive scan profiles
- browser automation integration

---

### AI Decision Layer
This is the unique innovation layer defined in your proposal. :contentReference[oaicite:1]{index=1}

Core responsibilities:
- severity prediction
- vulnerability confidence scoring
- duplicate suppression
- false-positive filtering
- intelligent remediation generation
- AI-based risk prioritization

This layer transforms raw scanner outputs into actionable, researcher-friendly findings.

---

## 🗄️ Database Architecture (Supabase PostgreSQL)

The platform uses **Supabase as the primary managed PostgreSQL backend**, replacing traditional MongoDB architecture for stronger relational consistency and cloud-native scalability.

### `users`
Stores authentication and RBAC data.

- `id`
- `email`
- `display_name`
- `role`
- `created_at`

### `targets`
Stores authorized target assets.

- `id`
- `user_id`
- `target_url`
- `scope_type`
- `created_at`

### `scans`
Stores scan execution lifecycle metadata.

- `id`
- `target_id`
- `scan_type`
- `status`
- `started_at`
- `completed_at`
- `severity_summary`

### `vulnerabilities`
Stores validated findings and PoC evidence.

- `id`
- `scan_id`
- `title`
- `severity`
- `cvss_score`
- `endpoint`
- `payload`
- `evidence`
- `remediation`
- `confidence_score`
- `created_at`

### `reports`
Stores generated bug bounty style reports.

- `id`
- `scan_id`
- `report_path`
- `generated_at`

---

## ⚙️ Professional Engineering Standards

The codebase is intentionally structured with maintainability and production readiness in mind.

### Code Quality
- strict TypeScript across frontend and backend
- modular services and utilities
- typed API contracts
- reusable scan engine interfaces
- scalable folder boundaries

### Security Engineering
- Supabase Row-Level Security (RLS)
- JWT authentication
- bcrypt hashing
- strict request validation
- environment variable isolation
- role-based route protection

### Reliability
- centralized error middleware
- structured logging pipeline
- scan retry-safe orchestration
- normalized response envelopes
- async-safe service abstractions

### Scalability
- SaaS-ready architecture
- cloud deployment friendly
- modular worker expansion support
- CI/CD compatible repository structure
- Docker-ready future deployment path

---

## 🛠️ Local Development Setup

### 1) Clone Repository
```bash
git clone https://github.com/your-username/AutoVuln-AI.git
cd AutoVuln-AI
