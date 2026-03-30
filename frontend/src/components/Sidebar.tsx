import { NavLink, useNavigate } from 'react-router-dom';
import { 
  LayoutDashboard, 
  PlusCircle, 
  History, 
  ShieldAlert, 
  FileText, 
  BrainCircuit, 
  Settings, 
  ShieldCheck,
  LogOut,
  Shield
} from 'lucide-react';
import { auth, signOut } from '../firebase';
import { authApi } from '../api';
import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

const navItems = [
  { icon: LayoutDashboard, label: 'Dashboard', path: '/' },
  { icon: PlusCircle, label: 'New Scan', path: '/new-scan' },
  { icon: History, label: 'Scan History', path: '/scans' },
  { icon: ShieldAlert, label: 'Vulnerabilities', path: '/vulnerabilities' },
  { icon: FileText, label: 'Reports', path: '/reports' },
  { icon: BrainCircuit, label: 'AI Insights', path: '/ai-insights' },
  { icon: Settings, label: 'Settings', path: '/settings' },
  { icon: ShieldCheck, label: 'Admin', path: '/admin' },
];

export default function Sidebar() {
  const navigate = useNavigate();

  const handleSignOut = async () => {
    await signOut(auth);
    authApi.logout();
    navigate('/login');
  };

  return (
    <aside className="w-64 border-r border-white/5 flex flex-col bg-[#0a0a0c] z-20">
      <div className="p-8">
        <div className="flex items-center gap-3 text-[#ff2770]">
          <div className="w-10 h-10 rounded-xl bg-[#ff2770]/10 flex items-center justify-center border border-[#ff2770]/20 shadow-[0_0_20px_rgba(255,39,112,0.2)]">
            <Shield className="w-6 h-6" />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white">AutoVuln-AI</h1>
        </div>
      </div>

      <nav className="flex-1 px-4 space-y-1">
        {navItems.map((item) => (
          <NavLink
            key={item.path}
            to={item.path}
            className={({ isActive }) => cn(
              "flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all duration-200 group relative",
              isActive 
                ? "bg-[#ff2770]/10 text-[#ff2770] border border-[#ff2770]/20 shadow-[0_0_15px_rgba(255,39,112,0.1)]" 
                : "text-slate-500 hover:text-slate-200 hover:bg-white/5"
            )}
          >
            <item.icon className={cn(
              "w-5 h-5 transition-colors",
              "group-hover:text-[#ff2770]"
            )} />
            {item.label}
            {/* Active Indicator */}
            <div className={cn(
              "absolute left-0 w-1 h-6 bg-[#ff2770] rounded-r-full transition-all duration-300 shadow-[0_0_10px_#ff2770]",
              "opacity-0 scale-y-0",
              "group-[.active]:opacity-100 group-[.active]:scale-y-100"
            )} />
          </NavLink>
        ))}
      </nav>

      <div className="p-4 border-t border-white/5">
        <button 
          onClick={handleSignOut}
          className="flex items-center gap-3 w-full px-4 py-3 rounded-lg text-sm font-medium text-slate-500 hover:text-red-400 hover:bg-red-500/5 transition-all group"
        >
          <LogOut className="w-5 h-5 group-hover:translate-x-1 transition-transform" />
          Sign Out
        </button>
      </div>
    </aside>
  );
}
