-- SQL Schema for Supabase (PostgreSQL)
-- Run this in the Supabase SQL Editor

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 1. Users Table
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  email TEXT UNIQUE NOT NULL,
  password TEXT, -- Nullable for Google Auth users
  display_name TEXT NOT NULL,
  bio TEXT,
  role TEXT DEFAULT 'developer',
  google_id TEXT UNIQUE,
  reset_token TEXT,
  reset_token_expiry TIMESTAMP WITH TIME ZONE,
  notification_settings JSONB DEFAULT '{"Critical Vulnerabilities": true, "Scan Completions": true, "System Alerts": false, "Security News": true}',
  is_2fa_enabled BOOLEAN DEFAULT FALSE,
  two_factor_secret TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Migration script (if table already exists)
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT;
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS notification_settings JSONB DEFAULT '{"Critical Vulnerabilities": true, "Scan Completions": true, "System Alerts": false, "Security News": true}';
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS is_2fa_enabled BOOLEAN DEFAULT FALSE;
-- ALTER TABLE users ADD COLUMN IF NOT EXISTS two_factor_secret TEXT;

-- 2. Scans Table
CREATE TABLE IF NOT EXISTS scans (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  target_url TEXT NOT NULL,
  scan_type TEXT NOT NULL,
  status TEXT DEFAULT 'Pending',
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
  critical_hits INTEGER DEFAULT 0,
  high_hits INTEGER DEFAULT 0,
  medium_hits INTEGER DEFAULT 0,
  low_hits INTEGER DEFAULT 0
);

-- 3. Vulnerabilities Table
CREATE TABLE IF NOT EXISTS vulnerabilities (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name TEXT NOT NULL,
  endpoint TEXT,
  severity TEXT NOT NULL,
  cvss_base NUMERIC,
  description TEXT NOT NULL,
  poc TEXT,
  remediation TEXT NOT NULL,
  confidence NUMERIC,
  confidence_level TEXT,
  reasoning TEXT,
  suggested_payload TEXT,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
  exploit_result TEXT,
  exploit_status TEXT DEFAULT 'Not Attempted',
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulnerabilities ENABLE ROW LEVEL SECURITY;

-- RLS Policies (Simplified for Service Role usage, but good for client-side too)
-- Note: Service role bypasses these by default.

-- Users: Users can see their own profile
CREATE POLICY "Users can view own profile" ON users
  FOR SELECT USING (auth.uid() = id);

CREATE POLICY "Users can update own profile" ON users
  FOR UPDATE USING (auth.uid() = id);

-- Scans: Users can see their own scans
CREATE POLICY "Users can view own scans" ON scans
  FOR SELECT USING (auth.uid() = user_id);

CREATE POLICY "Users can insert own scans" ON scans
  FOR INSERT WITH CHECK (auth.uid() = user_id);

-- Vulnerabilities: Users can see their own vulnerabilities
CREATE POLICY "Users can view own vulnerabilities" ON vulnerabilities
  FOR SELECT USING (auth.uid() = user_id);
