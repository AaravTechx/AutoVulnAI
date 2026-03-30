import { Outlet, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './Sidebar';
import { Bell, Search, User, LogOut } from 'lucide-react';
import { auth, signOut, onAuthStateChanged } from '../firebase';
import { authApi } from '../api';
import { useState, useEffect } from 'react';

export default function Layout() {
  const navigate = useNavigate();
  const location = useLocation();
  const [userProfile, setUserProfile] = useState<{ displayName: string, email: string, role: string, avatarUrl: string } | null>(null);
  const [showNotifications, setShowNotifications] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        // In a real app, you would fetch the role from your database.
        // For now, we'll assign 'Admin' if the email contains 'admin', otherwise 'User'.
        const role = user.email?.toLowerCase().includes('admin') ? 'CyberOps_Admin' : 'Security_Analyst';
        setUserProfile({
          displayName: user.displayName || user.email?.split('@')[0] || 'User',
          email: user.email || '',
          role: role,
          avatarUrl: localStorage.getItem('avatarUrl') || `https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email || 'admin'}`
        });
      } else {
        setUserProfile(null);
      }
    });

    const handleProfileUpdate = () => {
      setUserProfile(prev => {
        if (!prev) return null;
        return {
          ...prev,
          avatarUrl: localStorage.getItem('avatarUrl') || prev.avatarUrl
        };
      });
    };

    window.addEventListener('profileUpdated', handleProfileUpdate);

    return () => {
      unsubscribe();
      window.removeEventListener('profileUpdated', handleProfileUpdate);
    };
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      setToast(`Searching for "${searchQuery}"... (Global search coming soon)`);
      setTimeout(() => setToast(null), 3000);
    }
  };

  const handleSignOut = async () => {
    await signOut(auth);
    authApi.logout();
    navigate('/login');
  };

  return (
    <div className="flex h-screen bg-[#0a0a0c] text-slate-200 overflow-hidden font-sans">
      <Sidebar />
      
      <main className="flex-1 flex flex-col overflow-hidden relative">
        {/* Header */}
        <header className="h-16 border-b border-white/5 flex items-center justify-between px-8 bg-[#0a0a0c]/80 backdrop-blur-md z-10">
          <div className="flex items-center gap-4 flex-1 max-w-xl">
            <form onSubmit={handleSearch} className="relative w-full">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="text" 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search assets, scans, or CVEs..." 
                className="w-full bg-white/5 border border-white/10 rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-[#ff2770]/50 transition-colors"
              />
            </form>
          </div>

          <div className="flex items-center gap-6">
            <div className="relative">
              <button 
                onClick={() => setShowNotifications(!showNotifications)}
                className="relative p-2 text-slate-400 hover:text-white transition-colors"
              >
                <Bell className="w-5 h-5" />
                <span className="absolute top-2 right-2 w-2 h-2 bg-[#ff2770] rounded-full border-2 border-[#0a0a0c] shadow-[0_0_10px_#ff2770]"></span>
              </button>
              
              {/* Notifications Dropdown */}
              {showNotifications && (
                <div className="absolute right-0 mt-2 w-80 bg-[#111114] border border-white/10 rounded-2xl shadow-2xl overflow-hidden z-50">
                  <div className="p-4 border-b border-white/5 flex justify-between items-center">
                    <h3 className="text-sm font-bold text-white">Notifications</h3>
                    <span className="text-[10px] bg-[#ff2770]/20 text-[#ff2770] px-2 py-0.5 rounded uppercase font-bold">2 New</span>
                  </div>
                  <div className="max-h-64 overflow-y-auto">
                    <div className="p-4 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer">
                      <p className="text-xs font-bold text-red-400 mb-1">Critical Vulnerability Found</p>
                      <p className="text-[10px] text-slate-400">SQL Injection detected on target-alpha.local</p>
                      <p className="text-[9px] text-slate-500 mt-2">Just now</p>
                    </div>
                    <div className="p-4 border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer">
                      <p className="text-xs font-bold text-emerald-400 mb-1">Scan Completed</p>
                      <p className="text-[10px] text-slate-400">Weekly perimeter scan finished successfully.</p>
                      <p className="text-[9px] text-slate-500 mt-2">2 hours ago</p>
                    </div>
                  </div>
                  <div className="p-3 text-center border-t border-white/5">
                    <button className="text-[10px] text-slate-400 hover:text-white uppercase tracking-widest font-bold transition-colors">Mark all as read</button>
                  </div>
                </div>
              )}
            </div>
            
            <div 
              onClick={() => navigate('/settings')}
              className="flex items-center gap-3 pl-6 border-l border-white/10 cursor-pointer group"
            >
              <div className="text-right hidden sm:block">
                <p className="text-sm font-medium text-white group-hover:text-[#ff2770] transition-colors">{userProfile?.displayName || 'Loading...'}</p>
                <p className="text-[10px] text-slate-500 uppercase tracking-wider">{userProfile?.role || 'User'}</p>
              </div>
              <div className="w-10 h-10 rounded-full bg-gradient-to-br from-[#ff2770] to-[#ff2770]/50 p-0.5 shadow-[0_0_15px_rgba(255,39,112,0.3)] group-hover:scale-110 transition-transform">
                <img 
                  src={userProfile?.avatarUrl || `https://api.dicebear.com/7.x/avataaars/svg?seed=${userProfile?.email || 'admin'}`} 
                  alt="Profile" 
                  className="w-full h-full rounded-full object-cover border-2 border-[#0a0a0c] bg-[#111114]"
                  referrerPolicy="no-referrer"
                />
              </div>
            </div>
          </div>
        </header>

        {/* Toast Notification */}
        {toast && (
          <div className="absolute top-20 right-8 z-50 bg-[#111114] border border-[#ff2770]/50 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-3 animate-in fade-in slide-in-from-top-5">
            <Bell className="w-4 h-4 text-[#ff2770]" />
            <p className="text-sm">{toast}</p>
          </div>
        )}

        {/* Content Area */}
        <div className="flex-1 overflow-y-auto p-8 custom-scrollbar">
          <Outlet />
        </div>

        {/* Footer */}
        <footer className="h-12 border-t border-white/5 flex items-center justify-between px-8 text-[10px] text-slate-500 uppercase tracking-widest bg-[#0a0a0c]">
          <p>© 2026 AutoVuln-AI Security. Licensed for Enterprise use.</p>
          <div className="flex gap-6">
            <a href="#" className="hover:text-[#ff2770] transition-colors">Privacy Policy</a>
            <a href="#" className="hover:text-[#ff2770] transition-colors">System Status</a>
            <span>v2.4.1-stable</span>
          </div>
        </footer>
      </main>
    </div>
  );
}
