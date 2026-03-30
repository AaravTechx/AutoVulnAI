# AutoVuln-AI: Automated Security Assessment Platform

## 🚀 Project Overview
AutoVuln-AI is a full-stack security assessment platform designed to automate the discovery and reporting of common web vulnerabilities. Built as a Final Year Project (FYP), it leverages the **MERN Stack** (MongoDB, Express, React, Node.js) to provide a scalable, real-time security monitoring dashboard.

---

## 🏗️ System Architecture (MERN)

The application follows a standard **Client-Server-Database** architecture:

### 1. Frontend (React + Vite)
- **Framework:** React 19 with TypeScript for type safety.
- **Styling:** Tailwind CSS for a modern, responsive UI.
- **State Management:** React Hooks (useState, useEffect) and Context API.
- **Routing:** React Router 7 for client-side navigation.
- **Animations:** Motion (formerly Framer Motion) for smooth transitions.

### 2. Backend (Node.js + Express)
- **Runtime:** Node.js with TypeScript.
- **API:** RESTful API built with Express.
- **Validation:** Zod for robust request body validation.
- **Authentication:** JWT (JSON Web Tokens) for secure, stateless sessions.
- **Security:** Bcryptjs for password hashing.

### 3. Database (MongoDB + Mongoose)
- **Database:** MongoDB (NoSQL) for flexible data modeling.
- **ODM:** Mongoose for schema definition and database interaction.

---

## 📊 Database Schema (Mongoose Models)

### User Model
Stores user credentials and roles.
- `uid`: Unique identifier (string)
- `email`: User email (unique)
- `password`: Hashed password
- `displayName`: User's full name
- `role`: Access level (admin, developer, user)

### Scan Model
Stores metadata about security scans.
- `targetUrl`: The URL being scanned.
- `scanType`: Type of scan (Full, Quick, etc.)
- `status`: Current state (Pending, Completed, Failed)
- `severityHits`: Summary of findings (Critical, High, Medium, Low counts)

### Vulnerability Model
Stores detailed information about discovered security flaws.
- `name`: Vulnerability title (e.g., SQL Injection)
- `severity`: Impact level
- `cvssBase`: Numerical score (0-10)
- `endpoint`: The specific URL/API where the flaw was found.

---

## 🛠️ Setup & Maintenance Guide

### 1. Database Setup
- **Local:** Install MongoDB Community Edition and run it on `localhost:27017`.
- **Cloud:** Use [MongoDB Atlas](https://www.mongodb.com/cloud/atlas) for a managed cloud database.
- **Connection:** Set the `MONGODB_URI` in your `.env` file.

### 2. Maintenance & Control
- **GUI Control:** Use **MongoDB Compass** to visually manage your data, run queries, and inspect schemas.
- **Backups:** Use `mongodump` and `mongorestore` for manual backups.
- **Indexing:** Ensure fields like `userId` and `email` are indexed for performance (handled automatically by Mongoose unique constraints).

---

## 🛡️ Avoiding "Vibe Coding" (Professional Best Practices)

To ensure this project stands out as a professional engineering effort rather than a shallow AI-generated demo, we have implemented the following:

1. **Strict Type Safety:** Using TypeScript across the entire stack to prevent runtime errors.
2. **Request Validation:** Every API endpoint uses **Zod** to validate incoming data before processing it.
3. **Professional Logging:** A custom `logger.ts` utility provides structured logs with timestamps and severity levels.
4. **Global Error Handling:** A centralized middleware in `server.ts` catches all errors and returns consistent, meaningful JSON responses.
5. **Separation of Concerns:** Logic is divided into Models, Controllers (in server.ts), and Middleware.
6. **Environment Isolation:** Sensitive keys and database URLs are managed strictly through `.env` files.
7. **Security Headers:** CORS is configured to restrict unauthorized access.

---

## 📈 Future Enhancements
- **Real-time Notifications:** Integrate WebSockets for live scan updates.
- **Dockerization:** Containerize the app for easier deployment.
- **CI/CD:** Implement automated testing with Jest and GitHub Actions.
