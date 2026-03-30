import { useState, useEffect } from 'react';
import { 
  User, Lock, Bell, Shield, 
  Globe, Cpu, Database, Save,
  CheckCircle2, AlertCircle, Eye, EyeOff,
  Mail, Send, Loader2
} from 'lucide-react';
import { motion } from 'motion/react';
import { auth } from '../firebase';
import { authApi } from '../api';

export default function Settings() {
  const [activeTab, setActiveTab] = useState('Profile');
  const [showApiKey, setShowApiKey] = useState(false);
  const [testEmail, setTestEmail] = useState('');
  const [emailLoading, setEmailLoading] = useState(false);
  const [emailStatus, setEmailStatus] = useState<{ success?: boolean; message?: string } | null>(null);
  const [is2FAEnabled, setIs2FAEnabled] = useState(false);
  const [show2FAModal, setShow2FAModal] = useState(false);
  const [twoFAData, setTwoFAData] = useState<{ secret: string; qrCodeUrl: string } | null>(null);
  const [twoFAVerifyCode, setTwoFAVerifyCode] = useState('');
  const [twoFALoading, setTwoFALoading] = useState(false);
  const [twoFAError, setTwoFAError] = useState('');

  // Profile State
  const [profile, setProfile] = useState({
    displayName: '',
    email: '',
    bio: 'Lead security researcher at AutoVuln-AI. Focused on automated vulnerability discovery and AI-driven threat modeling.',
    avatarUrl: ''
  });
  const [originalProfile, setOriginalProfile] = useState({ ...profile });

  const [notifications, setNotifications] = useState({
    'Critical Vulnerabilities': true,
    'Scan Completions': true,
    'System Alerts': false,
    'Security News': true
  });

  const toggleNotification = (title: string) => {
    setNotifications(prev => ({
      ...prev,
      [title as keyof typeof prev]: !prev[title as keyof typeof prev]
    }));
  };

  const handleRegenerateKey = () => {
    if (window.confirm('Are you sure you want to regenerate your API key? All existing integrations will be broken.')) {
      setEmailStatus({ success: true, message: 'API key regenerated successfully!' });
      setTimeout(() => setEmailStatus(null), 3000);
    }
  };

  const handleRevokeAccess = () => {
    if (window.confirm('Are you sure you want to revoke all API access?')) {
      setEmailStatus({ success: true, message: 'API access revoked.' });
      setTimeout(() => setEmailStatus(null), 3000);
    }
  };

  const [passwordForm, setPasswordForm] = useState({
    current: '',
    new: '',
    confirm: ''
  });

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (passwordForm.new !== passwordForm.confirm) {
      setEmailStatus({ success: false, message: 'Passwords do not match.' });
      return;
    }
    
    setEmailLoading(true);
    try {
      await authApi.changePassword(passwordForm.current, passwordForm.new);
      setEmailStatus({ success: true, message: 'Password updated successfully!' });
      setPasswordForm({ current: '', new: '', confirm: '' });
      setTimeout(() => setEmailStatus(null), 3000);
    } catch (error: any) {
      setEmailStatus({ success: false, message: error.message || 'Failed to update password.' });
    } finally {
      setEmailLoading(false);
    }
  };

  useEffect(() => {
    const user = authApi.getCurrentUser();
    if (user) {
      const initialProfile = {
        displayName: user.displayName || user.email?.split('@')[0] || 'User',
        email: user.email || '',
        bio: user.bio || 'Lead security researcher at AutoVuln-AI. Focused on automated vulnerability discovery and AI-driven threat modeling.',
        avatarUrl: localStorage.getItem('avatarUrl') || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email || 'admin'}`
      };
      setProfile(initialProfile);
      setOriginalProfile(initialProfile);
      
      if (user.notifications) {
        setNotifications(user.notifications);
      }
      if (user.is2FAEnabled !== undefined) {
        setIs2FAEnabled(user.is2FAEnabled);
      }
    }
  }, []);

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setProfile({ ...profile, avatarUrl: reader.result as string });
      };
      reader.readAsDataURL(file);
    }
  };

  const handle2FAToggle = async () => {
    if (is2FAEnabled) {
      if (window.confirm('Are you sure you want to disable Two-Factor Authentication? This will make your account less secure.')) {
        try {
          setTwoFALoading(true);
          const response = await authApi.disable2FA();
          if (response.warning) {
            console.warn('2FA disabled with warning:', response.warning);
          }
          setIs2FAEnabled(false);
          const user = authApi.getCurrentUser();
          if (user) {
            localStorage.setItem('user', JSON.stringify({ ...user, is_2fa_enabled: false }));
          }
        } catch (error: any) {
          alert(error.message || 'Failed to disable 2FA');
        } finally {
          setTwoFALoading(false);
        }
      }
    } else {
      try {
        setTwoFALoading(true);
        setTwoFAError('');
        const data = await authApi.setup2FA();
        setTwoFAData(data);
        setShow2FAModal(true);
      } catch (error: any) {
        alert(error.message || 'Failed to initiate 2FA setup');
      } finally {
        setTwoFALoading(false);
      }
    }
  };

  const handleVerify2FA = async () => {
    if (!twoFAVerifyCode || twoFAVerifyCode.length !== 6) {
      setTwoFAError('Please enter a valid 6-digit code');
      return;
    }

    try {
      setTwoFALoading(true);
      setTwoFAError('');
      const response = await authApi.verify2FA(twoFAVerifyCode, twoFAData!.secret);
      
      if (response.warning) {
        console.warn('2FA enabled with warning:', response.warning);
        // We can show a toast or a small message here if we had a toast system
      }

      setIs2FAEnabled(true);
      setShow2FAModal(false);
      setTwoFAData(null);
      setTwoFAVerifyCode('');
      const user = authApi.getCurrentUser();
      if (user) {
        localStorage.setItem('user', JSON.stringify({ ...user, is_2fa_enabled: true }));
      }
    } catch (error: any) {
      setTwoFAError(error.message || 'Invalid verification code');
    } finally {
      setTwoFALoading(false);
    }
  };

  const handleSave = async () => {
    setEmailLoading(true);
    try {
      const user = authApi.getCurrentUser();
      if (user) {
        // Update profile
        await authApi.updateProfile(profile.displayName, profile.bio);
        
        // Update settings (notifications & 2FA)
        await authApi.updateSettings(notifications, is2FAEnabled);

        if (profile.avatarUrl) {
          localStorage.setItem('avatarUrl', profile.avatarUrl);
          window.dispatchEvent(new Event('profileUpdated'));
        }
      }
      setOriginalProfile({ ...profile });
      setEmailStatus({ success: true, message: 'Settings saved successfully!' });
      setTimeout(() => setEmailStatus(null), 3000);
    } catch (error: any) {
      console.error('Save error:', error);
      setEmailStatus({ success: false, message: error.message || 'Failed to save settings.' });
    } finally {
      setEmailLoading(false);
    }
  };

  const handleCancel = () => {
    setProfile({ ...originalProfile });
  };

  const handleTestEmail = async () => {
    if (!testEmail) return;
    setEmailLoading(true);
    setEmailStatus(null);
    try {
      const res = await fetch(`/api/diag/email-test?email=${encodeURIComponent(testEmail)}`);
      const data = await res.json();
      if (res.ok) {
        setEmailStatus({ success: true, message: 'Test email sent! Check your inbox (and spam folder).' });
      } else {
        setEmailStatus({ 
          success: false, 
          message: `${data.error}${data.tip ? ` Tip: ${data.tip}` : ''}` 
        });
      }
    } catch (err) {
      setEmailStatus({ success: false, message: 'Failed to connect to diagnostic endpoint.' });
    } finally {
      setEmailLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      <div>
        <h1 className="text-3xl font-bold text-white tracking-tight">System Settings</h1>
        <p className="text-sm text-slate-500 mt-1">Manage your account preferences and security configurations.</p>
      </div>

      <div className="flex flex-col md:flex-row gap-8">
        {/* Sidebar Tabs */}
        <div className="w-full md:w-64 space-y-1">
          {[
            { id: 'Profile', icon: User },
            { id: 'Security', icon: Shield },
            { id: 'Notifications', icon: Bell },
            { id: 'API Access', icon: Cpu },
            { id: 'Infrastructure', icon: Database },
          ].map(tab => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "w-full flex items-center gap-3 px-4 py-3 rounded-xl text-sm font-medium transition-all",
                activeTab === tab.id ? "bg-[#ff2770] text-white shadow-lg shadow-[#ff2770]/20" : "text-slate-500 hover:text-slate-300 hover:bg-white/5"
              )}
            >
              <tab.icon className="w-4 h-4" />
              {tab.id}
            </button>
          ))}
        </div>

        {/* Content Area */}
        <div className="flex-1 space-y-6">
          <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl space-y-8">
            {activeTab === 'Profile' && (
              <div className="space-y-6">
                <div className="flex items-center gap-6 pb-8 border-b border-white/5">
                  <div className="relative group">
                    <img src={profile.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${profile.email || 'admin'}`} alt="Avatar" className="w-20 h-20 rounded-2xl object-cover border-2 border-white/10 bg-black" referrerPolicy="no-referrer" />
                    <label className="absolute inset-0 bg-black/60 rounded-2xl flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity text-[10px] font-bold uppercase text-white cursor-pointer">
                      Change
                      <input type="file" accept="image/*" className="hidden" onChange={handleImageUpload} />
                    </label>
                  </div>
                  <div>
                    <h3 className="text-lg font-bold text-white">{profile.displayName}</h3>
                    <p className="text-sm text-slate-500">{profile.email.toLowerCase().includes('admin') ? 'CyberOps_Admin' : 'Security_Analyst'}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Display Name</label>
                    <input 
                      type="text" 
                      value={profile.displayName} 
                      onChange={(e) => setProfile({ ...profile, displayName: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all" 
                    />
                  </div>
                  <div className="space-y-2">
                    <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Work Email</label>
                    <input 
                      type="email" 
                      value={profile.email} 
                      readOnly
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-slate-400 focus:outline-none cursor-not-allowed" 
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="text-xs font-bold text-slate-500 uppercase tracking-widest">Bio / Description</label>
                  <textarea 
                    rows={3} 
                    value={profile.bio} 
                    onChange={(e) => setProfile({ ...profile, bio: e.target.value })}
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all resize-none"
                  ></textarea>
                </div>
              </div>
            )}

            {activeTab === 'Notifications' && (
              <div className="space-y-6">
                <h3 className="text-lg font-bold text-white">Notification Preferences</h3>
                <div className="space-y-4">
                  {[
                    { title: 'Critical Vulnerabilities', desc: 'Get notified immediately when a critical vulnerability is found.' },
                    { title: 'Scan Completions', desc: 'Receive a report summary when a scan finishes.' },
                    { title: 'System Alerts', desc: 'Stay updated on infrastructure health and maintenance.' },
                    { title: 'Security News', desc: 'Weekly digest of security trends and CVE updates.' }
                  ].map((item, i) => (
                    <div key={i} className="flex items-center justify-between p-4 bg-white/5 border border-white/10 rounded-2xl">
                      <div>
                        <h4 className="text-sm font-bold text-white">{item.title}</h4>
                        <p className="text-xs text-slate-500">{item.desc}</p>
                      </div>
                      <button 
                        onClick={() => toggleNotification(item.title)}
                        className={cn(
                          "w-12 h-6 rounded-full relative transition-all duration-300",
                          notifications[item.title as keyof typeof notifications] ? "bg-[#ff2770]" : "bg-white/10"
                        )}
                      >
                        <div className={cn(
                          "absolute top-1 w-4 h-4 bg-white rounded-full shadow-lg transition-all duration-300",
                          notifications[item.title as keyof typeof notifications] ? "right-1" : "left-1"
                        )}></div>
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {activeTab === 'Security' && (
              <div className="space-y-6">
                <div className="flex items-center justify-between p-4 bg-[#ff2770]/5 border border-[#ff2770]/10 rounded-2xl">
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-xl bg-[#ff2770]/10 flex items-center justify-center text-[#ff2770]">
                      <Lock className="w-5 h-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-white">Two-Factor Authentication</h4>
                      <p className="text-xs text-slate-500">Add an extra layer of security to your account.</p>
                    </div>
                  </div>
                  <button 
                    onClick={handle2FAToggle}
                    disabled={twoFALoading}
                    className={`px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-widest transition-all ${is2FAEnabled ? 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30' : 'bg-[#ff2770] text-white'}`}
                  >
                    {twoFALoading ? 'Processing...' : (is2FAEnabled ? 'Enabled' : 'Enable')}
                  </button>
                </div>

                <form onSubmit={handlePasswordChange} className="space-y-4">
                  <h4 className="text-sm font-bold text-white">Change Password</h4>
                  <div className="space-y-4">
                    <input 
                      type="password" 
                      placeholder="Current Password" 
                      value={passwordForm.current}
                      onChange={(e) => setPasswordForm({ ...passwordForm, current: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all" 
                    />
                    <input 
                      type="password" 
                      placeholder="New Password" 
                      value={passwordForm.new}
                      onChange={(e) => setPasswordForm({ ...passwordForm, new: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all" 
                    />
                    <input 
                      type="password" 
                      placeholder="Confirm New Password" 
                      value={passwordForm.confirm}
                      onChange={(e) => setPasswordForm({ ...passwordForm, confirm: e.target.value })}
                      className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all" 
                    />
                    <button 
                      type="submit"
                      className="px-6 py-2 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                    >
                      Update Password
                    </button>
                  </div>
                </form>
              </div>
            )}

            {activeTab === 'API Access' && (
              <div className="space-y-6">
                <div className="p-6 bg-white/5 border border-white/10 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white">Production API Key</h4>
                    <span className="text-[10px] font-bold text-emerald-400 uppercase tracking-widest">Active</span>
                  </div>
                  <div className="relative">
                    <input 
                      type={showApiKey ? 'text' : 'password'} 
                      readOnly 
                      value="av_live_51N8k2L4p9Q1m0Z7x..." 
                      className="w-full bg-black/40 border border-white/10 rounded-xl py-3 pl-4 pr-12 text-xs font-mono text-[#ff2770] focus:outline-none" 
                    />
                    <button 
                      onClick={() => setShowApiKey(!showApiKey)}
                      className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                    >
                      {showApiKey ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                  <div className="flex gap-4">
                    <button 
                      onClick={handleRegenerateKey}
                      className="text-[10px] font-bold text-[#ff2770] uppercase tracking-widest hover:underline"
                    >
                      Regenerate Key
                    </button>
                    <button 
                      onClick={handleRevokeAccess}
                      className="text-[10px] font-bold text-red-400 uppercase tracking-widest hover:underline"
                    >
                      Revoke Access
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  <h4 className="text-sm font-bold text-white">Webhook URL</h4>
                  <input type="text" placeholder="https://your-domain.com/webhooks/autovuln" className="w-full bg-white/5 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all" />
                  <p className="text-[10px] text-slate-500">We'll send POST requests to this URL for every critical vulnerability detected.</p>
                </div>
              </div>
            )}

            {activeTab === 'Infrastructure' && (
              <div className="space-y-6">
                <div className="p-4 bg-orange-500/5 border border-orange-500/10 rounded-2xl flex items-start gap-4">
                  <div className="w-10 h-10 rounded-xl bg-orange-500/10 flex items-center justify-center text-orange-500 shrink-0">
                    <AlertCircle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-sm font-bold text-white">Database Initialization Required</h4>
                    <p className="text-xs text-slate-500 leading-relaxed">
                      If you are seeing "table not found" errors, you need to initialize your Supabase database. 
                      Copy the SQL below and run it in your <strong>Supabase SQL Editor</strong>.
                    </p>
                  </div>
                </div>

                <div className="space-y-4 pt-6 border-t border-white/5">
                  <div className="flex items-center gap-2 mb-2">
                    <Mail className="w-4 h-4 text-[#ff2770]" />
                    <h4 className="text-sm font-bold text-white uppercase tracking-widest">Email Diagnostics</h4>
                  </div>
                  
                  <div className="p-6 bg-white/5 border border-white/10 rounded-2xl space-y-4">
                    <p className="text-xs text-slate-400">
                      Test your Resend configuration by sending a test email. 
                      Note: If using <strong>onboarding@resend.dev</strong>, you can only send to the email you used to sign up for Resend.
                    </p>
                    
                    <div className="flex gap-3">
                      <input 
                        type="email" 
                        value={testEmail}
                        onChange={(e) => setTestEmail(e.target.value)}
                        placeholder="Enter test email address"
                        className="flex-1 bg-black/40 border border-white/10 rounded-xl py-3 px-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all"
                      />
                      <button 
                        onClick={handleTestEmail}
                        disabled={emailLoading || !testEmail}
                        className="px-6 py-3 bg-[#ff2770] hover:bg-[#ff2770]/80 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-sm font-bold flex items-center gap-2 transition-all"
                      >
                        {emailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                        Send Test
                      </button>
                    </div>

                    {emailStatus && (
                      <div className={`p-4 rounded-xl text-xs flex items-start gap-3 ${emailStatus.success ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/20' : 'bg-red-500/10 text-red-400 border border-red-500/20'}`}>
                        {emailStatus.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                        <p>{emailStatus.message}</p>
                      </div>
                    )}
                  </div>
                </div>

                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="text-sm font-bold text-white uppercase tracking-widest">Schema SQL</h4>
                    <button 
                      onClick={() => {
                        const sql = `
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
  low_hits INTEGER DEFAULT 0,
  logs TEXT[] DEFAULT '{}'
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
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);

-- Enable Row Level Security (RLS)
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE scans ENABLE ROW LEVEL SECURITY;
ALTER TABLE vulnerabilities ENABLE ROW LEVEL SECURITY;

-- RLS Policies
CREATE POLICY "Users can view own profile" ON users FOR SELECT USING (auth.uid() = id);
CREATE POLICY "Users can view own scans" ON scans FOR SELECT USING (auth.uid() = user_id);
CREATE POLICY "Users can insert own scans" ON scans FOR INSERT WITH CHECK (auth.uid() = user_id);
CREATE POLICY "Users can view own vulnerabilities" ON vulnerabilities FOR SELECT USING (auth.uid() = user_id);
                        `;
                        navigator.clipboard.writeText(sql.trim());
                        alert('SQL copied to clipboard!');
                      }}
                      className="text-[10px] font-bold text-[#ff2770] hover:underline uppercase tracking-widest"
                    >
                      Copy to Clipboard
                    </button>
                  </div>
                  <div className="relative group">
                    <pre className="w-full bg-black/40 border border-white/5 rounded-2xl p-6 text-[10px] text-slate-400 font-mono overflow-x-auto max-h-[400px] scrollbar-thin scrollbar-thumb-white/10">
{`-- SQL Schema for Supabase (PostgreSQL)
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
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  scan_id UUID REFERENCES scans(id) ON DELETE CASCADE,
  timestamp TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
);`}
                    </pre>
                  </div>
                </div>
              </div>
            )}

            <div className="pt-8 border-t border-white/5 flex justify-end gap-4">
              <button 
                onClick={handleCancel}
                className="px-6 py-3 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-slate-400 hover:text-white hover:bg-white/10 transition-all"
              >
                Cancel
              </button>
              <button 
                onClick={handleSave}
                disabled={emailLoading}
                className="px-6 py-3 bg-[#ff2770] hover:bg-[#ff2770]/80 disabled:opacity-50 disabled:cursor-not-allowed text-white rounded-xl text-sm font-bold shadow-lg shadow-[#ff2770]/20 flex items-center gap-2 transition-all"
              >
                {emailLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                Save Changes
              </button>
            </div>
          </div>
        </div>
      </div>
      {/* 2FA Setup Modal */}
      {show2FAModal && twoFAData && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <motion.div 
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full max-w-md bg-[#120808] border border-white/10 rounded-2xl p-6 shadow-2xl"
          >
            <div className="text-center mb-6">
              <div className="w-16 h-16 rounded-2xl bg-[#ff2770]/20 flex items-center justify-center mx-auto mb-4">
                <Lock className="w-8 h-8 text-[#ff2770]" />
              </div>
              <h3 className="text-xl font-bold text-white">Setup 2FA</h3>
              <p className="text-white/50 text-sm mt-2">
                Scan this QR code with your authenticator app (like Google Authenticator or Authy).
              </p>
            </div>

            <div className="bg-white p-4 rounded-xl mb-6 flex justify-center">
              <img src={twoFAData.qrCodeUrl} alt="2FA QR Code" className="w-48 h-48" />
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-white/50 uppercase tracking-wider mb-2">
                  Verification Code
                </label>
                <input 
                  type="text"
                  maxLength={6}
                  placeholder="000000"
                  value={twoFAVerifyCode}
                  onChange={(e) => setTwoFAVerifyCode(e.target.value.replace(/\D/g, ''))}
                  className="w-full px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white focus:outline-none focus:border-[#ff2770] transition-colors text-center text-2xl tracking-[0.5em] font-mono"
                />
                {twoFAError && (
                  <p className="text-red-500 text-xs mt-2 text-center">{twoFAError}</p>
                )}
              </div>

              <div className="flex gap-3">
                <button 
                  onClick={() => {
                    setShow2FAModal(false);
                    setTwoFAData(null);
                    setTwoFAVerifyCode('');
                  }}
                  className="flex-1 px-4 py-3 bg-white/5 border border-white/10 rounded-xl text-white text-sm font-medium hover:bg-white/10 transition-colors"
                >
                  Cancel
                </button>
                <button 
                  onClick={handleVerify2FA}
                  disabled={twoFALoading || twoFAVerifyCode.length !== 6}
                  className="flex-1 px-4 py-3 bg-[#ff2770] rounded-xl text-white text-sm font-medium hover:bg-[#ff2770]/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {twoFALoading ? 'Verifying...' : 'Verify & Enable'}
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
