-- Create Database
CREATE DATABASE IF NOT EXISTS autovuln_db;
USE autovuln_db;

-- Users Table
CREATE TABLE IF NOT EXISTS users (
    id INT AUTO_INCREMENT PRIMARY KEY,
    uid VARCHAR(255) UNIQUE NOT NULL, -- Keep uid for compatibility or use as a unique string ID
    email VARCHAR(255) UNIQUE NOT NULL,
    password VARCHAR(255) NOT NULL,
    displayName VARCHAR(255),
    role ENUM('admin', 'analyst', 'developer') DEFAULT 'developer',
    createdAt TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

-- Scans Table
CREATE TABLE IF NOT EXISTS scans (
    id VARCHAR(255) PRIMARY KEY,
    targetUrl VARCHAR(255) NOT NULL,
    scanType ENUM('Full Internal', 'Quick Scan', 'Compliance', 'Database Scan', 'Full External') NOT NULL,
    status ENUM('Running', 'Completed', 'Failed', 'Pending') DEFAULT 'Pending',
    timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    critical_hits INT DEFAULT 0,
    high_hits INT DEFAULT 0,
    medium_hits INT DEFAULT 0,
    low_hits INT DEFAULT 0,
    userId VARCHAR(255) NOT NULL,
    FOREIGN KEY (userId) REFERENCES users(uid) ON DELETE CASCADE
);

-- Vulnerabilities Table
CREATE TABLE IF NOT EXISTS vulnerabilities (
    id VARCHAR(255) PRIMARY KEY,
    scanId VARCHAR(255) NOT NULL,
    name VARCHAR(255) NOT NULL,
    endpoint VARCHAR(255),
    severity ENUM('Critical', 'High', 'Medium', 'Low') NOT NULL,
    cvssBase DECIMAL(3,1),
    description TEXT,
    poc TEXT,
    remediation TEXT,
    confidence INT,
    userId VARCHAR(255) NOT NULL,
    FOREIGN KEY (scanId) REFERENCES scans(id) ON DELETE CASCADE,
    FOREIGN KEY (userId) REFERENCES users(uid) ON DELETE CASCADE
);

-- Password Reset Tokens (Optional for Forgot Password)
CREATE TABLE IF NOT EXISTS password_resets (
    id INT AUTO_INCREMENT PRIMARY KEY,
    email VARCHAR(255) NOT NULL,
    token VARCHAR(255) NOT NULL,
    expiresAt TIMESTAMP NOT NULL,
    INDEX (email)
);
