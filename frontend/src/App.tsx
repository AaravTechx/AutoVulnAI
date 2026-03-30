import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Auth from './pages/Auth';
import ForgotPassword from './pages/ForgotPassword';
import NewScan from './pages/NewScan';
import Scans from './pages/Scans';
import Vulnerabilities from './pages/Vulnerabilities';
import Reports from './pages/Reports';
import AIInsights from './pages/AIInsights';
import Admin from './pages/Admin';
import Settings from './pages/Settings';
import ResetPassword from './pages/ResetPassword';

export default function App() {
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [dbError, setDbError] = useState<string | null>(null);

  useEffect(() => {
    const checkUser = () => {
      const userStr = localStorage.getItem('user');
      if (userStr) {
        setUser(JSON.parse(userStr));
      }
      setLoading(false);
    };
    checkUser();
    
    // Also check for health
    const checkHealth = async () => {
      try {
        const res = await fetch('/api/health');
        const data = await res.json();
        if (!res.ok) {
          setDbError(data.message || 'Database connection error');
        }
      } catch (err) {
        console.error('Health check failed:', err);
      }
    };
    checkHealth();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-[#0a0a0c] text-white">
        <div className="animate-spin rounded-full h-12 w-12 border-t-2 border-b-2 border-[#ff2770] shadow-[0_0_15px_rgba(255,39,112,0.3)]"></div>
      </div>
    );
  }

  return (
    <Router>
      {dbError && (
        <div className="fixed top-0 left-0 w-full bg-red-500/90 text-white p-2 text-center text-xs font-bold z-[9999] flex items-center justify-center gap-2 backdrop-blur-sm">
          <span>⚠️ {dbError}</span>
          <button 
            onClick={() => window.location.reload()} 
            className="underline hover:no-underline"
          >
            Retry
          </button>
        </div>
      )}
      <Routes>
        <Route path="/login" element={!user ? <Auth /> : <Navigate to="/" />} />
        <Route path="/signup" element={!user ? <Auth /> : <Navigate to="/" />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        
        <Route element={user ? <Layout /> : <Navigate to="/login" />}>
          <Route path="/" element={<Dashboard />} />
          <Route path="/dashboard" element={<Navigate to="/" />} />
          <Route path="/new-scan" element={<NewScan />} />
          <Route path="/scans" element={<Scans />} />
          <Route path="/vulnerabilities" element={<Vulnerabilities />} />
          <Route path="/reports" element={<Reports />} />
          <Route path="/ai-insights" element={<AIInsights />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/settings" element={<Settings />} />
        </Route>
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
    </Router>
  );
}
