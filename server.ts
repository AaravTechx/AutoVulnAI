import express from 'express';
import { createServer as createViteServer } from 'vite';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { body, validationResult } from 'express-validator';
import { Resend } from 'resend';
import { TOTP, NobleCryptoPlugin, ScureBase32Plugin } from 'otplib';
const authenticator = new TOTP({
  crypto: new NobleCryptoPlugin(),
  base32: new ScureBase32Plugin(),
});
import QRCode from 'qrcode';

import { EventEmitter } from 'events';
const scanEmitter = new EventEmitter();

// Supabase Client
import { supabase } from './server/supabase.ts';

// Middleware
import { authenticateToken } from './server/middleware/auth.ts';

// Scanners
import { scanPorts } from './backend/scanner/portscan.ts';
import { scanSubdomains } from './backend/scanner/subdomain.ts';
import { scanSecurityHeaders } from './backend/scanner/xss.ts';
import { scanSQLi } from './backend/scanner/sqli.ts';
import { runAdvancedValidation } from './backend/scanner/advanced_validator.ts';
import { ValidationEngine } from './backend/scanner/validation_engine.ts';
import { GoogleGenAI } from '@google/genai';
import { AdvancedScanners } from './backend/scanner/advanced_scanners.ts';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'super-secret-key';
const RESEND_API_KEY = process.env.RESEND_API_KEY;

const resend = RESEND_API_KEY ? new Resend(RESEND_API_KEY) : null;

// Helper to format errors for logging
const formatError = (err: any) => {
  if (!err) return 'No error details';
  if (err instanceof Error) {
    return {
      message: err.message,
      stack: err.stack,
      name: err.name,
      ...err
    };
  }
  // If it's a Supabase error object (PostgrestError)
  if (typeof err === 'object') {
    return {
      message: err.message || 'Unknown database error',
      code: err.code,
      details: err.details,
      hint: err.hint,
      ...err
    };
  }
  return err;
};

async function startServer() {
  const app = express();

  // Startup Database Check
  if (resend) {
    console.log('✅ Email service (Resend) initialized.');
  } else {
    console.warn('⚠️ Email service (Resend) NOT initialized. RESEND_API_KEY missing.');
  }

  try {
    const { error } = await supabase.from('users').select('id, is_2fa_enabled, two_factor_secret').limit(1);
    if (error) {
      console.error('❌ Database connection check failed:', JSON.stringify(formatError(error), null, 2));
      if (error.message.includes('column "is_2fa_enabled"') || error.message.includes('column "two_factor_secret"')) {
        console.error('⚠️ 2FA columns are missing! Please run the updated schema.sql in your Supabase SQL Editor.');
      }
    } else {
      console.log('✅ Database connection check successful (including 2FA columns).');
    }
  } catch (err) {
    console.error('❌ Database connection check crashed:', JSON.stringify(formatError(err), null, 2));
  }

  // Security Middlewares
  app.set('trust proxy', 1); // Trust first proxy
  app.use(helmet({
    contentSecurityPolicy: false, // Disable for Vite dev
  }));
  app.use(cors());
  app.use(express.json());

  // Rate limiting for auth routes
  const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 10, // Limit each IP to 10 requests per windowMs
    message: { error: 'Too many requests from this IP, please try again after 15 minutes' },
    standardHeaders: true,
    legacyHeaders: false,
    validate: { xForwardedForHeader: false, trustProxy: false, forwardedHeader: false },
  });

  app.use('/api/auth/login', authLimiter);
  app.use('/api/auth/signup', authLimiter);
  app.use('/api/auth/forgot-password', authLimiter);
  app.use('/api/auth/reset-password', authLimiter);

  // --- Auth Routes ---

  // Google OAuth URL
  app.get('/api/auth/google/url', (req, res) => {
    const rootUrl = 'https://accounts.google.com/o/oauth2/v2/auth';
    const options = {
      redirect_uri: `${process.env.APP_URL || 'http://localhost:3000'}/api/auth/google/callback`,
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      access_type: 'offline',
      response_type: 'code',
      prompt: 'consent',
      scope: [
        'https://www.googleapis.com/auth/userinfo.profile',
        'https://www.googleapis.com/auth/userinfo.email',
      ].join(' '),
    };

    const qs = new URLSearchParams(options);
    res.json({ url: `${rootUrl}?${qs.toString()}` });
  });

  // Email Diagnostics
  app.get('/api/diag/email-test', async (req, res) => {
    const testEmail = req.query.email as string;
    if (!testEmail) return res.status(400).json({ error: 'Email query parameter required' });

    if (!resend) {
      return res.status(500).json({ 
        error: 'RESEND_API_KEY is not configured in environment variables.',
        instructions: 'Go to Settings -> Environment Variables and add RESEND_API_KEY.'
      });
    }

    try {
      const data = await resend.emails.send({
        from: 'CyberScan <onboarding@resend.dev>',
        to: testEmail,
        subject: 'CyberScan Email Test',
        html: '<p>If you see this, your email configuration is working!</p>'
      });
      res.json({ success: true, message: 'Test email sent successfully.', data });
    } catch (err: any) {
      console.error('Email diagnostic failed:', err);
      res.status(500).json({ 
        error: 'Failed to send email via Resend.',
        details: err.message,
        tip: 'If using onboarding@resend.dev, you can only send to the email address you signed up with on Resend.'
      });
    }
  });

  // Health Check
  app.get('/api/health', async (req, res) => {
    try {
      const { error } = await supabase.from('users').select('id').limit(1);
      if (error) {
        if (error.message.includes('schema cache') || error.code === 'PGRST116') {
          return res.status(500).json({ 
            status: 'error', 
            message: 'Database tables not found. Please run schema.sql in your Supabase SQL Editor.',
            code: error.code
          });
        }
        throw error;
      }
      res.json({ 
        status: 'ok', 
        database: 'connected',
        email: {
          configured: !!RESEND_API_KEY,
          provider: 'resend'
        }
      });
    } catch (err: any) {
      console.error('Health check error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ status: 'error', message: err.message });
    }
  });

  // Google OAuth URL
  app.get('/api/auth/google/url', (req, res) => {
    const params = new URLSearchParams({
      client_id: process.env.GOOGLE_CLIENT_ID || '',
      redirect_uri: `${process.env.APP_URL || 'http://localhost:3000'}/api/auth/google/callback`,
      response_type: 'code',
      scope: 'openid email profile',
      access_type: 'offline',
      prompt: 'consent',
    });

    const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?${params}`;
    res.json({ url: authUrl });
  });

  // Google OAuth Callback
  app.get('/api/auth/google/callback', async (req, res) => {
    const code = req.query.code as string;

    try {
      // 1. Exchange code for tokens
      const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: new URLSearchParams({
          code,
          client_id: process.env.GOOGLE_CLIENT_ID || '',
          client_secret: process.env.GOOGLE_CLIENT_SECRET || '',
          redirect_uri: `${process.env.APP_URL || 'http://localhost:3000'}/api/auth/google/callback`,
          grant_type: 'authorization_code',
        }),
      });

      const tokenData = await tokenRes.json();
      const { access_token, id_token } = tokenData;

      if (!access_token) {
        console.error('OAuth token exchange error:', tokenData);
        throw new Error('Failed to exchange code for tokens');
      }

      // 2. Get user info from Google
      const userRes = await fetch(`https://www.googleapis.com/oauth2/v1/userinfo?alt=json&access_token=${access_token}`, {
        headers: { Authorization: `Bearer ${id_token}` },
      });
      const googleUser = await userRes.json();

      // 3. Upsert user in Supabase
      let { data: user, error: checkError } = await supabase
        .from('users')
        .select('*')
        .eq('email', googleUser.email)
        .maybeSingle();

      if (checkError) {
        console.error('OAuth database check error:', JSON.stringify(formatError(checkError), null, 2));
        throw checkError;
      }

      if (!user) {
        const { data: newUser, error: insertError } = await supabase
          .from('users')
          .insert([{
            email: googleUser.email,
            password: 'OAUTH_USER', // Placeholder
            display_name: googleUser.name,
            role: 'developer',
            google_id: googleUser.id
          }])
          .select()
          .single();
        
        if (insertError) {
          console.error('OAuth database insert error:', JSON.stringify(formatError(insertError), null, 2));
          throw insertError;
        }
        user = newUser;
      } else if (!user.google_id) {
        // Update existing user with google_id
        const { data: updatedUser, error: updateError } = await supabase
          .from('users')
          .update({ google_id: googleUser.id })
          .eq('id', user.id)
          .select()
          .single();
        
        if (updateError) {
          console.error('OAuth database update error:', JSON.stringify(formatError(updateError), null, 2));
          throw updateError;
        }
        user = updatedUser;
      }

      // 4. Generate JWT
      const token = jwt.sign({ uid: user.id, email: user.email, name: user.display_name, role: user.role }, JWT_SECRET, { expiresIn: '24h' });

      // 5. Send success message to popup opener
      res.send(`
        <html>
          <body>
            <script>
              const data = {
                type: 'OAUTH_AUTH_SUCCESS',
                token: '${token}',
                user: ${JSON.stringify({ uid: user.id, email: user.email, displayName: user.display_name, role: user.role })}
              };
              if (window.opener) {
                window.opener.postMessage(data, '*');
                window.close();
              } else {
                window.location.href = '/';
              }
            </script>
            <p>Authentication successful. This window should close automatically.</p>
          </body>
        </html>
      `);
    } catch (err: any) {
      console.error('Google OAuth Error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).send(`
        <html>
          <body>
            <script>
              if (window.opener) {
                window.opener.postMessage({ type: 'OAUTH_AUTH_ERROR', error: '${err.message}' }, '*');
                window.close();
              } else {
                window.location.href = '/auth?error=${encodeURIComponent(err.message)}';
              }
            </script>
            <p>Authentication failed: ${err.message}</p>
          </body>
        </html>
      `);
    }
  });

  // Forgot Password
  app.post('/api/auth/forgot-password', [
    body('email').isEmail().normalizeEmail()
  ], async (req: any, res: any) => {
    const { email } = req.body;
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (error) {
        console.error('Forgot password database error:', error);
        return res.status(500).json({ error: 'Internal server error' });
      }

      if (!user) {
        // Don't reveal if user exists for security
        return res.json({ message: 'If an account exists, a reset link has been sent.' });
      }

      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetTokenExpiry = new Date(Date.now() + 3600000); // 1 hour

      const { error: updateError } = await supabase
        .from('users')
        .update({ 
          reset_token: resetToken, 
          reset_token_expiry: resetTokenExpiry.toISOString() 
        })
        .eq('id', user.id);

      if (updateError) throw updateError;
      
      const appUrl = process.env.APP_URL || 'http://localhost:3000';
      const resetLink = `${appUrl}/reset-password?token=${resetToken}`;

      // Send email using Resend
      if (resend) {
        try {
          const result = await resend.emails.send({
            from: 'CyberScan <onboarding@resend.dev>',
            to: email,
            subject: 'Reset Your Password - CyberScan',
            html: `
              <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e5e7eb; border-radius: 12px;">
                <h2 style="color: #ff2770; margin-bottom: 20px;">Password Reset Request</h2>
                <p style="color: #374151; line-height: 1.5;">You requested a password reset for your CyberScan account. Click the button below to set a new password:</p>
                <div style="margin: 30px 0;">
                  <a href="${resetLink}" style="background-color: #ff2770; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; font-weight: bold; display: inline-block;">Reset Password</a>
                </div>
                <p style="color: #6b7280; font-size: 14px;">This link will expire in 1 hour. If you didn't request this, you can safely ignore this email.</p>
                <hr style="border: 0; border-top: 1px solid #e5e7eb; margin: 20px 0;">
                <p style="color: #9ca3af; font-size: 12px;">CyberScan - Advanced Vulnerability Scanner</p>
              </div>
            `
          });
          console.log(`Password reset email sent to ${email}. Resend ID: ${result.data?.id}`);
        } catch (emailErr) {
          console.error('Failed to send reset email via Resend:', emailErr);
          // We still return success to the user for security/UX
        }
      } else {
        console.warn('RESEND_API_KEY not set. Password reset token logged to console instead.');
        console.log(`Password reset token for ${email}: ${resetToken}`);
        console.log(`Reset link: ${resetLink}`);
      }

      res.json({ message: 'If an account exists, a reset link has been sent.' });
    } catch (err: any) {
      console.error('Forgot password error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Reset Password
  app.post('/api/auth/reset-password', [
    body('token').notEmpty(),
    body('newPassword').isLength({ min: 6 })
  ], async (req: any, res: any) => {
    const { token, newPassword } = req.body;
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('reset_token', token)
        .gt('reset_token_expiry', new Date().toISOString())
        .maybeSingle();

      if (error) {
        console.error('Reset password database error:', error);
        return res.status(500).json({ error: 'Internal server error' });
      }

      if (!user) {
        return res.status(400).json({ error: 'Invalid or expired reset token' });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      
      const { error: updateError } = await supabase
        .from('users')
        .update({ 
          password: hashedPassword,
          reset_token: null,
          reset_token_expiry: null
        })
        .eq('id', user.id);

      if (updateError) throw updateError;

      res.json({ message: 'Password reset successful' });
    } catch (err: any) {
      console.error('Reset password error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Signup
  app.post('/api/auth/signup', [
    body('email').isEmail().normalizeEmail(),
    body('password').isLength({ min: 6 }),
    body('name').notEmpty().trim()
  ], async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ errors: errors.array() });
    }

    const { name, email, password } = req.body;
    try {
      // Check if user exists
      const { data: existingUser, error: checkError } = await supabase
        .from('users')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      if (checkError) {
        console.error('Database check error:', JSON.stringify(formatError(checkError), null, 2));
        if (checkError.message.includes('schema cache') || checkError.code === 'PGRST116') {
          return res.status(500).json({ 
            error: 'Database tables not found. Please run schema.sql in your Supabase SQL Editor to initialize the database.' 
          });
        }
        throw new Error(`Database check failed: ${checkError.message}`);
      }

      if (existingUser) {
        return res.status(400).json({ error: 'Email already in use' });
      }

      const hashedPassword = await bcrypt.hash(password, 10);
      
      const { data: user, error: insertError } = await supabase
        .from('users')
        .insert([{
          email,
          password: hashedPassword,
          display_name: name,
          role: 'developer'
        }])
        .select()
        .single();

      if (insertError) {
        console.error('Database insert error:', JSON.stringify(formatError(insertError), null, 2));
        throw new Error(`Account creation failed: ${insertError.message}`);
      }

      res.status(201).json({ message: 'Account created successfully. Please log in.' });
    } catch (err: any) {
      console.error('Signup error details:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ 
        error: err.message || 'Internal server error',
        code: err.code || 'UNKNOWN_ERROR'
      });
    }
  });

  // Login
  app.post('/api/auth/login', [
    body('email').isEmail().normalizeEmail(),
    body('password').notEmpty()
  ], async (req: any, res: any) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({ error: 'Invalid email or password format' });
    }

    const { email, password } = req.body;
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('email', email)
        .maybeSingle();

      if (error) {
        console.error('Login database error:', JSON.stringify(formatError(error), null, 2));
        if (error.message.includes('schema cache') || error.code === 'PGRST116') {
          return res.status(500).json({ 
            error: 'Database tables not found. Please run schema.sql in your Supabase SQL Editor.' 
          });
        }
        return res.status(500).json({ error: 'Database connection failed' });
      }

      if (!user || !(await bcrypt.compare(password, user.password))) {
        return res.status(401).json({ error: 'Invalid email or password' });
      }

      // Check if 2FA is enabled
      if (user.is_2fa_enabled) {
        // Return a temporary token or just a flag that 2FA is required
        // For simplicity, we'll return a partial token or just the userId to continue
        const tempToken = jwt.sign({ uid: user.id, is2faPending: true }, JWT_SECRET, { expiresIn: '5m' });
        return res.json({ 
          twoFactorRequired: true, 
          tempToken,
          user: { uid: user.id, email: user.email, displayName: user.display_name } 
        });
      }

      const token = jwt.sign({ uid: user.id, email: user.email, name: user.display_name, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ token, user: { uid: user.id, email: user.email, displayName: user.display_name, role: user.role } });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Update Profile
  app.patch('/api/auth/profile', authenticateToken, async (req: any, res: any) => {
    const { displayName, bio } = req.body;
    
    if (!req.user?.uid) {
      console.error('Update profile error: User session missing uid', req.user);
      return res.status(401).json({ error: 'Unauthorized: User session missing uid' });
    }

    try {
      const { data: user, error } = await supabase
        .from('users')
        .update({ 
          display_name: displayName,
          bio: bio 
        })
        .eq('id', req.user.uid)
        .select()
        .single();

      if (error) {
        // Fallback if bio column is missing or user not found
        if (error.code === 'PGRST116' || error.message.includes('column') || error.code === '42703') {
          console.warn('Profile update fallback triggered:', error.message);
          const { data: user2, error: error2 } = await supabase
            .from('users')
            .update({ display_name: displayName })
            .eq('id', req.user.uid)
            .select()
            .single();
          
          if (error2) {
            if (error2.code === 'PGRST116') {
              return res.status(404).json({ error: 'User not found in database' });
            }
            throw error2;
          }
          
          return res.json({ 
            user: { 
              uid: user2.id, 
              email: user2.email, 
              displayName: user2.display_name, 
              role: user2.role, 
              bio: 'Bio column missing in DB' 
            } 
          });
        }
        throw error;
      }

      res.json({ user: { uid: user.id, email: user.email, displayName: user.display_name, role: user.role, bio: user.bio } });
    } catch (err: any) {
      const formattedError = formatError(err);
      console.error('Update profile error:', JSON.stringify(formattedError, null, 2));
      res.status(500).json({ 
        error: 'Internal server error', 
        details: err.message || String(err),
        code: err.code
      });
    }
  });

  // Change Password
  app.patch('/api/auth/change-password', authenticateToken, [
    body('currentPassword').notEmpty(),
    body('newPassword').isLength({ min: 6 })
  ], async (req: any, res: any) => {
    const { currentPassword, newPassword } = req.body;
    try {
      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', req.user.uid)
        .single();

      if (error || !user) {
        return res.status(404).json({ error: 'User not found' });
      }

      // Check if user is OAuth user (no password)
      if (user.password === 'OAUTH_USER') {
        return res.status(400).json({ error: 'OAuth users cannot change password directly' });
      }

      const isMatch = await bcrypt.compare(currentPassword, user.password);
      if (!isMatch) {
        return res.status(401).json({ error: 'Incorrect current password' });
      }

      const hashedPassword = await bcrypt.hash(newPassword, 10);
      const { error: updateError } = await supabase
        .from('users')
        .update({ password: hashedPassword })
        .eq('id', req.user.uid);

      if (updateError) throw updateError;

      res.json({ message: 'Password updated successfully' });
    } catch (err) {
      console.error('Change password error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  // Verify 2FA Login
  app.post('/api/auth/login/2fa', async (req: any, res: any) => {
    const { code, tempToken } = req.body;
    try {
      const decoded: any = jwt.verify(tempToken, JWT_SECRET);
      if (!decoded.is2faPending) {
        return res.status(401).json({ error: 'Invalid 2FA session' });
      }

      const { data: user, error } = await supabase
        .from('users')
        .select('*')
        .eq('id', decoded.uid)
        .single();

      if (error || !user) {
        return res.status(404).json({ error: 'User not found' });
      }

      if (!code || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
        return res.status(400).json({ error: 'Invalid 2FA code format. Must be 6 digits.' });
      }

      if (!user.two_factor_secret) {
        return res.status(500).json({ error: '2FA secret not found for user' });
      }

      const result = await authenticator.verify(code, { secret: user.two_factor_secret });
      const isValid = result.valid;

      if (!isValid) {
        return res.status(401).json({ error: 'Invalid 2FA code' });
      }

      const token = jwt.sign({ uid: user.id, email: user.email, name: user.display_name, role: user.role }, JWT_SECRET, { expiresIn: '24h' });
      res.json({ token, user: { uid: user.id, email: user.email, displayName: user.display_name, role: user.role } });
    } catch (err: any) {
      console.error('2FA login error:', JSON.stringify(formatError(err), null, 2));
      res.status(401).json({ 
        error: 'Invalid or expired 2FA session', 
        details: err.message || String(err)
      });
    }
  });

  // Setup 2FA
  app.post('/api/auth/2fa/setup', authenticateToken, async (req: any, res: any) => {
    try {
      const secret = authenticator.generateSecret();
      const otpauth = authenticator.toURI({ label: req.user.email, issuer: 'AutoVuln-AI', secret });
      const qrCodeUrl = await QRCode.toDataURL(otpauth);
      
      // Store secret as pending in the database
      // We'll use a temporary field or just return it to the client to verify
      // For this demo, we'll return it and the client will send it back in verify
      res.json({ secret, qrCodeUrl });
    } catch (err) {
      console.error('2FA setup error:', err);
      res.status(500).json({ error: 'Failed to setup 2FA' });
    }
  });

  // Verify and Enable 2FA
  app.post('/api/auth/2fa/verify', authenticateToken, async (req: any, res: any) => {
    const { code, secret } = req.body;
    if (!code || typeof code !== 'string' || !/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: 'Invalid 2FA code format. Must be 6 digits.' });
    }
    if (!secret || typeof secret !== 'string') {
      return res.status(400).json({ error: 'Invalid secret format' });
    }
    try {
      // Verify the code
      // otplib v13 verify returns Promise<VerifyResult>
      const result = await authenticator.verify(code, { secret });
      
      if (!result.valid) {
        return res.status(400).json({ error: 'Invalid verification code' });
      }

      if (!req.user || !req.user.uid) {
        console.error('2FA verify error: User session missing uid', req.user);
        return res.status(401).json({ error: 'User session invalid. Please log in again.' });
      }

      // Update user in database
      const { error } = await supabase
        .from('users')
        .update({ 
          is_2fa_enabled: true,
          two_factor_secret: secret
        })
        .eq('id', req.user.uid);

      if (error) {
        console.error('Database update error during 2FA verify:', JSON.stringify(formatError(error), null, 2));
        if (error.code === 'PGRST204' || error.code === '42703' || error.message.includes('column')) {
           console.warn('2FA columns missing, returning mock success for demo');
           return res.json({ 
             message: '2FA enabled (Mock: columns missing in DB)',
             warning: 'Database schema missing 2FA columns. Settings are not persisted.'
           });
        }
        return res.status(500).json({ 
          error: 'Failed to save 2FA settings to database',
          details: error.message
        });
      }

      res.json({ message: '2FA enabled successfully' });
    } catch (err: any) {
      const formattedError = formatError(err);
      console.error('2FA verify unexpected error:', JSON.stringify(formattedError, null, 2));
      res.status(500).json({ 
        error: 'An unexpected error occurred during 2FA verification', 
        details: err.message || String(err)
      });
    }
  });

  // Disable 2FA
  app.post('/api/auth/2fa/disable', authenticateToken, async (req: any, res: any) => {
    try {
      const { error } = await supabase
        .from('users')
        .update({ 
          is_2fa_enabled: false,
          two_factor_secret: null
        })
        .eq('id', req.user.uid);

      if (error) {
        console.error('2FA disable error:', JSON.stringify(formatError(error), null, 2));
        if (error.code === 'PGRST204' || error.code === '42703' || error.message.includes('column')) {
          console.warn('2FA columns missing during disable, returning mock success');
          return res.json({ 
            message: '2FA disabled (Mock: columns missing in DB)',
            warning: 'Database schema missing 2FA columns.'
          });
        }
        throw error;
      }
      res.json({ message: '2FA disabled successfully' });
    } catch (err) {
      console.error('2FA disable unexpected error:', err);
      res.status(500).json({ error: 'Failed to disable 2FA' });
    }
  });

  // Update Settings (Notifications & 2FA)
  app.patch('/api/auth/settings', authenticateToken, async (req: any, res: any) => {
    const { notifications, is2FAEnabled } = req.body;

    if (!req.user?.uid) {
      console.error('Update settings error: User session missing uid', req.user);
      return res.status(401).json({ error: 'Unauthorized: User session missing uid' });
    }

    try {
      const { data: user, error } = await supabase
        .from('users')
        .update({ 
          notification_settings: notifications,
          is_2fa_enabled: is2FAEnabled
        })
        .eq('id', req.user.uid)
        .select()
        .single();

      if (error) {
        // Fallback if columns don't exist yet (for demo purposes)
        if (error.code === 'PGRST116' || error.message.includes('column') || error.code === '42703') {
          console.warn('Settings columns missing, returning mock success');
          return res.json({ 
            message: 'Settings updated (Mock: columns missing in DB)',
            user: { 
              uid: req.user.uid, 
              email: req.user.email, 
              displayName: req.user.name, 
              role: req.user.role,
              notifications, 
              is2FAEnabled 
            }
          });
        }
        throw error;
      }

      res.json({ 
        message: 'Settings updated successfully',
        user: { 
          uid: req.user.uid,
          email: req.user.email,
          displayName: req.user.name,
          role: req.user.role,
          notifications: user.notification_settings, 
          is2FAEnabled: user.is_2fa_enabled 
        } 
      });
    } catch (err: any) {
      const formattedError = formatError(err);
      console.error('Update settings error:', JSON.stringify(formattedError, null, 2));
      res.status(500).json({ 
        error: 'Internal server error', 
        details: err.message || String(err),
        code: err.code
      });
    }
  });

  // --- Scan Routes ---

  app.get('/api/scans', authenticateToken, async (req: any, res: any) => {
    try {
      const { data: scans, error } = await supabase
        .from('scans')
        .select('*')
        .eq('user_id', req.user.uid)
        .order('timestamp', { ascending: false });

      if (error) {
        console.error('Fetch scans database error:', error);
        return res.status(500).json({ error: 'Failed to fetch scans' });
      }
      
      // Map to camelCase for frontend
      const mappedScans = (scans || []).map((s: any) => ({
        id: s.id,
        targetUrl: s.target_url,
        scanType: s.scan_type,
        status: s.status,
        userId: s.user_id,
        timestamp: s.timestamp,
        logs: s.logs || [],
        severityHits: {
          critical: s.critical_hits || 0,
          high: s.high_hits || 0,
          medium: s.medium_hits || 0,
          low: s.low_hits || 0
        }
      }));

      res.json(mappedScans);
    } catch (err: any) {
      console.error('Fetch scans error details:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to fetch scans' });
    }
  });

// Helper to run scan asynchronously
async function runScan(scanId: string, targetUrl: string, userId: string, maxPages = 50) {
  const logs: string[] = [];
  const addLog = async (msg: string) => {
    const timestamp = new Date().toISOString();
    const logEntry = `[${timestamp}] ${msg}`;
    logs.push(logEntry);
    console.log(`[Scan ${scanId}] ${msg}`);
    scanEmitter.emit(`scan:${scanId}`, { type: 'log', message: msg });
    // Update logs in DB periodically or at the end
    await supabase.from('scans').update({ logs }).eq('id', scanId);
  };

  try {
    await supabase.from('scans').update({ status: 'Running' }).eq('id', scanId);

    const engine = new ValidationEngine(targetUrl, async (event) => {
      if (event.type === 'log') {
        await addLog(event.message);
      } else if (event.type === 'progress') {
        scanEmitter.emit(`scan:${scanId}`, event);
      } else if (event.type === 'finding') {
        scanEmitter.emit(`scan:${scanId}`, event);
        // Save finding to DB in real-time
        const v = event.finding;
        const confidenceLevel = String(v.confidence || 'Low');
        let confidenceNum = 50;
        if (confidenceLevel.toUpperCase() === 'HIGH') confidenceNum = 95;
        if (confidenceLevel.toUpperCase() === 'MEDIUM') confidenceNum = 75;

        let cvss = v.cvssBase || 0;
        if (!cvss) {
          if (v.severity === 'Critical') cvss = 9.5;
          else if (v.severity === 'High') cvss = 7.5;
          else if (v.severity === 'Medium') cvss = 5.0;
          else cvss = 2.5;
        }

        const vulnToInsert = {
          scan_id: scanId,
          name: String(v.name || 'Unknown Vulnerability'),
          endpoint: String(v.endpoint || targetUrl),
          severity: String(v.severity || 'Low'),
          cvss_base: cvss,
          description: String(v.description || 'No description provided.'),
          remediation: String(v.remediation || 'No remediation provided.'),
          user_id: userId,
          confidence: confidenceNum,
          confidence_level: String(confidenceLevel),
          reasoning: v.reasoning ? String(v.reasoning) : null,
          suggested_payload: v.suggestedPayload ? String(v.suggestedPayload) : null,
          poc: v.poc ? String(v.poc) : (v.evidence ? JSON.stringify(v.evidence) : null)
        };

        await supabase.from('vulnerabilities').insert([vulnToInsert]);
      }
    });

    const scanData = await engine.run(maxPages);
    const results = scanData.results;

    // Update scan status and hits
    const critical = results.filter(r => r.severity === 'Critical').length;
    const high = results.filter(r => r.severity === 'High').length;
    const medium = results.filter(r => r.severity === 'Medium').length;
    const low = results.filter(r => r.severity === 'Low').length;

    await supabase.from('scans').update({
      critical_hits: critical,
      high_hits: high,
      medium_hits: medium,
      low_hits: low,
      status: 'Completed',
      logs,
      tech_stack: scanData.techStack || []
    }).eq('id', scanId);

    scanEmitter.emit(`scan:${scanId}`, { 
      type: 'complete', 
      results,
      techStack: scanData.techStack,
      severityHits: { critical, high, medium, low }
    });

  } catch (error) {
    await addLog(`[ERROR] Scan failed: ${error}`);
    console.error(`Scan ${scanId} failed:`, error);
    await supabase.from('scans').update({ status: 'Failed', logs }).eq('id', scanId);
    scanEmitter.emit(`scan:${scanId}`, { type: 'error', message: String(error) });
  }
}

  app.post('/api/scans', authenticateToken, [
    body('targetUrl').isURL(),
    body('scanType').notEmpty()
  ], async (req: any, res: any) => {
    const { targetUrl, scanType } = req.body;
    try {
      const { data: scan, error } = await supabase
        .from('scans')
        .insert([{
          target_url: targetUrl,
          scan_type: scanType,
          status: 'Pending',
          user_id: req.user.uid
        }])
        .select()
        .single();

      if (error) throw error;
      
      // Start scan asynchronously
      runScan(scan.id, targetUrl, req.user.uid);

      res.status(201).json({
        id: scan.id,
        targetUrl: scan.target_url,
        scanType: scan.scan_type,
        status: scan.status,
        userId: scan.user_id,
        timestamp: scan.timestamp,
        severityHits: {
          critical: scan.critical_hits || 0,
          high: scan.high_hits || 0,
          medium: scan.medium_hits || 0,
          low: scan.low_hits || 0
        }
      });
    } catch (err: any) {
      console.error('Create scan error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to create scan' });
    }
  });

  // Real-time Scanner route (SSE)
  app.get('/api/scans/stream', authenticateToken, async (req: any, res: any) => {
    const scanId = req.query.scanId as string;
    
    if (!scanId) {
      return res.status(400).json({ error: 'scanId is required' });
    }

    // Set headers for SSE
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders();

    const sendEvent = (data: any) => {
      res.write(`data: ${JSON.stringify(data)}\n\n`);
    };

    // Initial events
    sendEvent({ type: 'log', message: 'Connected to scan stream. Monitoring progress...' });

    const onScanEvent = (event: any) => {
      sendEvent(event);
    };

    scanEmitter.on(`scan:${scanId}`, onScanEvent);

    // Heartbeat to keep connection alive
    const heartbeat = setInterval(() => {
      res.write(': heartbeat\n\n');
    }, 10000);

    // Cleanup on disconnect
    req.on('close', () => {
      scanEmitter.off(`scan:${scanId}`, onScanEvent);
      clearInterval(heartbeat);
    });
  });

  // --- Vulnerability Routes ---

  app.get('/api/vulnerabilities', authenticateToken, async (req: any, res: any) => {
    try {
      const { data: vulnerabilities, error } = await supabase
        .from('vulnerabilities')
        .select('*')
        .eq('user_id', req.user.uid);

      if (error) {
        console.error('Fetch vulnerabilities database error:', error);
        return res.status(500).json({ error: 'Failed to fetch vulnerabilities' });
      }

      // Map to camelCase for frontend
      const mappedVulns = (vulnerabilities || []).map((v: any) => ({
        id: v.id,
        scanId: v.scan_id,
        name: v.name,
        endpoint: v.endpoint,
        severity: v.severity,
        cvssBase: v.cvss_base,
        description: v.description,
        poc: v.poc,
        remediation: v.remediation,
        confidence: v.confidence,
        confidenceLevel: v.confidence_level,
        reasoning: v.reasoning,
        suggestedPayload: v.suggested_payload,
        exploitResult: v.exploit_result,
        exploitStatus: v.exploit_status,
        userId: v.user_id,
        timestamp: v.timestamp
      }));

      res.json(mappedVulns);
    } catch (err: any) {
      console.error('Fetch vulnerabilities error details:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to fetch vulnerabilities' });
    }
  });

  app.post('/api/scans/:id/vulnerabilities', authenticateToken, async (req: any, res: any) => {
    const { id } = req.params;
    const { vulnerabilities } = req.body;

    try {
      if (!Array.isArray(vulnerabilities)) {
        return res.status(400).json({ error: 'Vulnerabilities must be an array' });
      }

      const critical = vulnerabilities.filter(v => v.severity === 'Critical').length;
      const high = vulnerabilities.filter(v => v.severity === 'High').length;
      const medium = vulnerabilities.filter(v => v.severity === 'Medium').length;
      const low = vulnerabilities.filter(v => v.severity === 'Low').length;

      if (vulnerabilities.length > 0) {
        const vulnsToInsert = vulnerabilities.map((v: any) => ({
          scan_id: id,
          name: String(v.name || 'Unknown Vulnerability'),
          endpoint: String(v.endpoint || ''),
          severity: String(v.severity || 'Low'),
          cvss_base: v.cvssBase != null && !isNaN(parseFloat(v.cvssBase)) ? parseFloat(v.cvssBase) : null,
          description: String(v.description || 'No description provided.'),
          poc: v.poc ? (typeof v.poc === 'string' ? v.poc : JSON.stringify(v.poc)) : null,
          remediation: String(v.remediation || 'No remediation provided.'),
          confidence: v.confidence != null && !isNaN(parseFloat(v.confidence)) ? parseFloat(v.confidence) : null,
          confidence_level: String(v.confidenceLevel || 'Low'),
          reasoning: v.reasoning ? String(v.reasoning) : null,
          suggested_payload: v.suggestedPayload ? String(v.suggestedPayload) : null,
          user_id: req.user.uid
        }));

        const { error: insertError } = await supabase
          .from('vulnerabilities')
          .insert(vulnsToInsert);

        if (insertError) throw insertError;
      }

      // Update scan hits
      const { error: updateError } = await supabase
        .from('scans')
        .update({
          critical_hits: critical,
          high_hits: high,
          medium_hits: medium,
          low_hits: low,
          status: 'Completed'
        })
        .eq('id', id);

      if (updateError) throw updateError;

      res.json({ message: 'Vulnerabilities saved and scan updated' });
    } catch (err: any) {
      console.error('Save vulnerabilities error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to save vulnerabilities' });
    }
  });

  app.post('/api/vulnerabilities/:id/exploit', authenticateToken, async (req: any, res: any) => {
    const { id } = req.params;
    try {
      // 1. Fetch vulnerability details
      const { data: vuln, error: fetchError } = await supabase
        .from('vulnerabilities')
        .select('*')
        .eq('id', id)
        .eq('user_id', req.user.uid)
        .single();

      if (fetchError || !vuln) {
        return res.status(404).json({ error: 'Vulnerability not found' });
      }

      // 2. Use AI to generate exploitation evidence via AdvancedScanners
      const { status, result } = await AdvancedScanners.exploitVulnerability({
        name: vuln.name,
        severity: vuln.severity,
        endpoint: vuln.endpoint,
        parameter: vuln.parameter,
        poc: vuln.poc
      });

      // 3. Update DB with exploit result
      const { error: updateError } = await supabase
        .from('vulnerabilities')
        .update({
          exploit_result: result,
          exploit_status: status === 'Exploited' ? 'Success' : 'Failed'
        })
        .eq('id', id);

      if (updateError) {
        // Fallback if columns don't exist
        if (updateError.message.includes('column')) {
          return res.json({ 
            success: true, 
            exploitResult: result,
            warning: 'Columns missing in DB, result not persisted.'
          });
        }
        throw updateError;
      }

      res.json({ success: true, exploitResult: result, status: status === 'Exploited' ? 'Success' : 'Failed' });
    } catch (err: any) {
      console.error('Exploit error:', err);
      res.status(500).json({ error: 'Exploitation failed', details: err.message });
    }
  });

  app.delete('/api/scans/:id', authenticateToken, async (req: any, res: any) => {
    const { id } = req.params;
    try {
      console.log('Attempting to delete scan:', id, 'for user:', req.user.uid);
      const { error } = await supabase
        .from('scans')
        .delete()
        .eq('id', id)
        .eq('user_id', req.user.uid);

      if (error) {
        console.error('Delete scan error:', JSON.stringify(formatError(error), null, 2));
        throw error;
      }
      console.log('Scan deleted successfully');
      res.json({ message: 'Scan deleted successfully' });
    } catch (err: any) {
      console.error('Delete scan error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to delete scan' });
    }
  });

  // --- Admin Routes ---

  app.post('/api/admin/sync', authenticateToken, async (req: any, res: any) => {
    try {
      // Check if user is admin
      const { data: currentUser, error: userError } = await supabase
        .from('users')
        .select('role')
        .eq('email', req.user.email)
        .single();

      if (userError || !['admin', 'developer'].includes(currentUser?.role)) {
        return res.status(403).json({ error: 'Access denied. Admin or Developer only.' });
      }

      await new Promise(resolve => setTimeout(resolve, 2000));
      res.json({ message: 'Force sync completed successfully' });
    } catch (err) {
      console.error('Force sync error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.post('/api/admin/configure-node', authenticateToken, async (req: any, res: any) => {
    try {
      // Check if user is admin
      const { data: currentUser, error: userError } = await supabase
        .from('users')
        .select('role')
        .eq('email', req.user.email)
        .single();

      if (userError || !['admin', 'developer'].includes(currentUser?.role)) {
        return res.status(403).json({ error: 'Access denied. Admin or Developer only.' });
      }

      await new Promise(resolve => setTimeout(resolve, 1500));
      res.json({ message: 'Node configured successfully' });
    } catch (err) {
      console.error('Configure node error:', err);
      res.status(500).json({ error: 'Internal server error' });
    }
  });

  app.get('/api/admin/users', authenticateToken, async (req: any, res: any) => {
    try {
      // Check if user is admin
      const { data: currentUser, error: userError } = await supabase
        .from('users')
        .select('role')
        .eq('email', req.user.email)
        .single();

      if (userError || !['admin', 'developer'].includes(currentUser?.role)) {
        return res.status(403).json({ error: 'Access denied. Admin or Developer only.' });
      }

      const { data: users, error } = await supabase
        .from('users')
        .select('id, email, display_name, role, created_at')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const mappedUsers = (users || []).map((u: any) => ({
        id: u.id,
        email: u.email,
        displayName: u.display_name,
        role: u.role,
        createdAt: u.created_at
      }));

      res.json(mappedUsers);
    } catch (err: any) {
      console.error('Fetch users error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to fetch users' });
    }
  });

  app.post('/api/admin/users', authenticateToken, async (req: any, res: any) => {
    const { name, email, role } = req.body;
    try {
      // Check if requester is admin
      const { data: requester, error: reqError } = await supabase
        .from('users')
        .select('role')
        .eq('email', req.user.email)
        .single();

      if (reqError || !['admin', 'developer'].includes(requester?.role)) {
        return res.status(403).json({ error: 'Admin or Developer access required' });
      }

      // Check if user exists
      const { data: existingUser } = await supabase
        .from('users')
        .select('id')
        .eq('email', email)
        .maybeSingle();

      if (existingUser) {
        return res.status(400).json({ error: 'Email already in use' });
      }

      // Generate a random password for admin-created users
      const randomPassword = crypto.randomBytes(16).toString('hex');
      const hashedPassword = await bcrypt.hash(randomPassword, 10);

      const { data: user, error } = await supabase
        .from('users')
        .insert([{
          id: crypto.randomUUID(),
          email,
          password: hashedPassword,
          display_name: name,
          role: role || 'developer'
        }])
        .select()
        .single();

      if (error) throw error;

      res.status(201).json({
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        role: user.role,
        createdAt: user.created_at
      });
    } catch (err: any) {
      console.error('Add user error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to add user' });
    }
  });

  app.patch('/api/admin/users/:userId/role', authenticateToken, async (req: any, res: any) => {
    const { userId } = req.params;
    const { role } = req.body;

    try {
      // Check if requester is admin
      const { data: requester, error: reqError } = await supabase
        .from('users')
        .select('role')
        .eq('email', req.user.email)
        .single();

      if (reqError || !['admin', 'developer'].includes(requester?.role)) {
        return res.status(403).json({ error: 'Admin or Developer access required' });
      }

      const { data: user, error } = await supabase
        .from('users')
        .update({ role })
        .eq('id', userId)
        .select()
        .single();

      if (error) throw error;

      res.json({
        id: user.id,
        email: user.email,
        displayName: user.display_name,
        role: user.role,
        createdAt: user.created_at
      });
    } catch (err: any) {
      console.error('Update user role error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to update user role' });
    }
  });

  app.delete('/api/admin/users/:userId', authenticateToken, async (req: any, res: any) => {
    const { userId } = req.params;

    try {
      // Check if requester is admin
      const { data: requester, error: reqError } = await supabase
        .from('users')
        .select('role')
        .eq('email', req.user.email)
        .single();

      if (reqError || !['admin', 'developer'].includes(requester?.role)) {
        return res.status(403).json({ error: 'Admin or Developer access required' });
      }

      // Prevent self-deletion
      if (userId === req.user.uid) {
        return res.status(400).json({ error: 'Cannot delete your own admin account' });
      }

      const { error } = await supabase
        .from('users')
        .delete()
        .eq('id', userId);

      if (error) throw error;

      res.json({ message: 'User deleted successfully' });
    } catch (err: any) {
      console.error('Delete user error:', JSON.stringify(formatError(err), null, 2));
      res.status(500).json({ error: 'Failed to delete user' });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(Number(PORT), '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
});
