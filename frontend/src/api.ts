
import { Scan, Vulnerability } from './types';

const API_URL = ''; // Relative to the same origin

import { auth } from './firebase';

// Helper to get token
const getToken = async () => {
  const token = localStorage.getItem('token');
  if (token) return token;
  
  if (auth.currentUser) {
    return await auth.currentUser.getIdToken();
  }
  return null;
};

// Helper to handle API requests
const request = async (url: string, options: RequestInit = {}) => {
  const token = await getToken();
  console.log('Sending request to:', url, 'Token:', token ? 'Present' : 'Missing');
  const headers = {
    ...options.headers,
    'Authorization': token ? `Bearer ${token}` : '',
  };
  
  const res = await fetch(`${API_URL}${url}`, { ...options, headers });
  
  if (res.status === 403 || res.status === 401) {
    // Token expired or invalid
    authApi.logout();
    window.location.href = '/login';
    throw new Error('Session expired');
  }
  
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || 'Request failed');
  }
  
  return res.json();
};

// Auth API
export const authApi = {
  async login(email: string, password: string) {
    const res = await fetch(`${API_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Login failed');
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    return data.user;
  },

  async signup(name: string, email: string, password: string) {
    const res = await fetch(`${API_URL}/api/auth/signup`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, password }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Signup failed');
    return data;
  },

  async forgotPassword(email: string) {
    const res = await fetch(`${API_URL}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Request failed');
    return data;
  },

  async resetPassword(token: string, newPassword: string) {
    const res = await fetch(`${API_URL}/api/auth/reset-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ token, newPassword }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Reset failed');
    return data;
  },

  logout() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },

  getCurrentUser() {
    const userStr = localStorage.getItem('user');
    return userStr ? JSON.parse(userStr) : null;
  },

  async updateProfile(displayName: string, bio: string) {
    const data = await request('/api/auth/profile', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ displayName, bio }),
    });
    
    // Update local storage
    const user = this.getCurrentUser();
    if (user) {
      const updatedUser = { ...user, displayName: data.user.displayName, bio: data.user.bio };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    }
    return data.user;
  },

  async changePassword(currentPassword: string, newPassword: string) {
    return await request('/api/auth/change-password', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ currentPassword, newPassword }),
    });
  },

  async updateSettings(notifications: any, is2FAEnabled: boolean) {
    const data = await request('/api/auth/settings', {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ notifications, is2FAEnabled }),
    });
    
    // Update local storage with new settings if returned
    const user = this.getCurrentUser();
    if (user && data.user) {
      const updatedUser = { ...user, ...data.user };
      localStorage.setItem('user', JSON.stringify(updatedUser));
      return updatedUser;
    }
    return data;
  },

  async setup2FA() {
    return await request('/api/auth/2fa/setup', {
      method: 'POST',
    });
  },

  async verify2FA(code: string, secret: string) {
    return await request('/api/auth/2fa/verify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, secret }),
    });
  },

  async disable2FA() {
    return await request('/api/auth/2fa/disable', {
      method: 'POST',
    });
  },

  async verifyLogin2FA(code: string, tempToken: string) {
    const res = await fetch(`${API_URL}/api/auth/login/2fa`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code, tempToken }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error || 'Invalid 2FA code');
    
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));
    return data;
  }
};

// Data API
export const dataApi = {
  async getScans(): Promise<Scan[]> {
    return await request('/api/scans');
  },

  async createScan(targetUrl: string, scanType: string): Promise<Scan> {
    return await request('/api/scans', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ targetUrl, scanType }),
    });
  },

  async getVulnerabilities(): Promise<Vulnerability[]> {
    return await request('/api/vulnerabilities');
  },

  async addVulnerabilitiesToScan(scanId: string, vulnerabilities: any[]): Promise<any> {
    return await request(`/api/scans/${scanId}/vulnerabilities`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ vulnerabilities }),
    });
  },

  async deleteScan(scanId: string): Promise<any> {
    return await request(`/api/scans/${scanId}`, {
      method: 'DELETE',
    });
  }
};

// Admin API
export const adminApi = {
  async getUsers() {
    return await request('/api/admin/users');
  },

  async updateUserRole(userId: string, role: string) {
    return await request(`/api/admin/users/${userId}/role`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role }),
    });
  },

  async deleteUser(userId: string) {
    return await request(`/api/admin/users/${userId}`, {
      method: 'DELETE',
    });
  },

  async addUser(name: string, email: string, role: string) {
    return await request('/api/admin/users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, role }),
    });
  },

  async forceSync() {
    return await request('/api/admin/sync', {
      method: 'POST',
    });
  },

  async configureNode() {
    return await request('/api/admin/configure-node', {
      method: 'POST',
    });
  }
};
