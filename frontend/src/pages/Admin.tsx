import { useState, useEffect } from 'react';
import { 
  ShieldCheck, Users, Activity, Clock, 
  Search, Filter, Plus, MoreVertical,
  CheckCircle2, AlertCircle, RefreshCw,
  Server, Database, Cpu, Lock, ChevronRight
} from 'lucide-react';
import { motion } from 'motion/react';
import { adminApi, dataApi } from '../api';
import { formatDistanceToNow } from 'date-fns';

export default function Admin() {
  const [users, setUsers] = useState<any[]>([]);
  const [activeScans, setActiveScans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [scansLoading, setScansLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchUsers = async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await adminApi.getUsers();
      setUsers(data);
    } catch (err: any) {
      console.error('Failed to fetch users:', err);
      setError(err.message || 'Failed to fetch users');
    } finally {
      setLoading(false);
    }
  };

  const fetchScans = async () => {
    try {
      setScansLoading(true);
      const data = await dataApi.getScans();
      // Filter for running or pending scans
      const active = data.filter(s => s.status === 'Running' || s.status === 'Pending').slice(0, 3);
      setActiveScans(active);
    } catch (err) {
      console.error('Failed to fetch scans:', err);
    } finally {
      setScansLoading(false);
    }
  };

  const handleUpdateRole = async (userId: string, newRole: string) => {
    try {
      await adminApi.updateUserRole(userId, newRole);
      fetchUsers();
    } catch (err) {
      console.error('Failed to update role:', err);
    }
  };

  const handleDeleteUser = async (userId: string) => {
    if (!window.confirm('Are you sure you want to delete this user?')) return;
    try {
      await adminApi.deleteUser(userId);
      fetchUsers();
    } catch (err) {
      console.error('Failed to delete user:', err);
    }
  };

  const handleAction = async (action: string) => {
    try {
      if (action === 'Force Sync') {
        const res = await adminApi.forceSync();
        alert(res.message);
      } else if (action === 'Configure Node') {
        const res = await adminApi.configureNode();
        alert(res.message);
      } else {
        alert(`${action} triggered! This would perform system-wide ${action.toLowerCase()} in production.`);
      }
    } catch (err: any) {
      console.error(`Failed to perform ${action}:`, err);
      alert(`Failed to perform ${action}: ${err.message || 'An unexpected error occurred'}`);
    }
  };

  const handleAddUser = async () => {
    const name = prompt('Enter new user display name:');
    const email = prompt('Enter new user email:');
    if (name && email) {
      try {
        await adminApi.addUser(name, email, 'developer');
        alert(`User ${name} (${email}) added successfully!`);
        fetchUsers();
      } catch (err: any) {
        alert(`Failed to add user: ${err.message}`);
      }
    }
  };

  const safeFormatDate = (dateString: string | undefined) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    return isNaN(date.getTime()) ? 'N/A' : formatDistanceToNow(date, { addSuffix: true });
  };

  useEffect(() => {
    fetchUsers();
    fetchScans();
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Admin Command Center</h1>
          <p className="text-sm text-slate-500 mt-1">Overseeing system-wide performance, user roles, and organizational security posture.</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => handleAction('Force Sync')}
            className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm font-medium hover:bg-white/10 transition-all flex items-center gap-2"
          >
            <RefreshCw className="w-4 h-4" /> Force Sync
          </button>
          <button 
            onClick={() => handleAction('Configure Node')}
            className="px-4 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-[#ff2770]/20"
          >
            <Cpu className="w-4 h-4" /> Configure Node
          </button>
        </div>
      </div>

      {error && (
        <div className="bg-red-500/10 border border-red-500/20 text-red-500 p-4 rounded-lg mb-6">
          {error}
        </div>
      )}

      {/* System Health Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Active User Sessions</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-white">1,284</h4>
            <Users className="w-5 h-5 text-[#ff2770]" />
          </div>
          <p className="text-[10px] text-emerald-400 font-bold mt-2">+12% vs last 24h</p>
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Avg. API Latency</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-white">84ms</h4>
            <Activity className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-[10px] text-emerald-400 font-bold mt-2">-5ms vs last 24h</p>
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">System Uptime</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-white">99.98%</h4>
            <CheckCircle2 className="w-5 h-5 text-emerald-500" />
          </div>
          <p className="text-[10px] text-slate-500 font-bold mt-2">Stable vs last 24h</p>
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Resource Load</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-white">42.5%</h4>
            <Database className="w-5 h-5 text-orange-500" />
          </div>
          <p className="text-[10px] text-red-400 font-bold mt-2">+4.2% vs last 24h</p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* System Analytics */}
        <div className="lg:col-span-2 bg-[#111114] border border-white/5 p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-bold text-white">System Analytics</h3>
              <p className="text-sm text-slate-500">Real-time infrastructure performance telemetry.</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#ff2770]"></div>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Latency</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-purple-500"></div>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Load</span>
              </div>
            </div>
          </div>
          <div className="h-[250px] w-full relative">
            <svg className="w-full h-full" viewBox="0 0 800 250">
              <path 
                d="M0,200 Q100,180 200,150 T400,100 T600,120 T800,180" 
                fill="none" 
                stroke="#ff2770" 
                strokeWidth="3" 
                className="drop-shadow-[0_0_10px_rgba(255,39,112,0.5)]"
              />
              <path 
                d="M0,220 Q100,200 200,180 T400,150 T600,180 T800,220" 
                fill="none" 
                stroke="#a855f7" 
                strokeWidth="3" 
                className="drop-shadow-[0_0_10px_rgba(168,85,247,0.5)]"
              />
            </svg>
          </div>
          <div className="flex justify-between mt-4 text-[10px] text-slate-500 uppercase tracking-widest font-bold">
            <span>00:00</span>
            <span>04:00</span>
            <span>08:00</span>
            <span>12:00</span>
            <span>16:00</span>
            <span>20:00</span>
            <span>23:59</span>
          </div>
        </div>

        {/* Active Scans Monitor */}
        <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-2 text-[#ff2770]">
              <Activity className="w-5 h-5" />
              <h3 className="text-sm font-bold uppercase tracking-widest">Active Scans</h3>
            </div>
            <span className="text-[10px] font-bold text-[#ff2770] uppercase tracking-widest animate-pulse">Live Monitor</span>
          </div>
          <div className="space-y-6">
            {scansLoading ? (
              <p className="text-xs text-slate-500">Loading active scans...</p>
            ) : activeScans.length > 0 ? (
              activeScans.map((scan, i) => (
                <div key={i} className="space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="text-xs font-bold text-white">{scan.targetUrl}</p>
                      <p className="text-[10px] text-slate-500 mt-1">{scan.scanType}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-[10px] font-bold text-[#ff2770]">SC-{scan.id.substring(0, 4)}</p>
                      <p className="text-[10px] text-slate-500 mt-1">{safeFormatDate(scan.timestamp)}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <div className="flex-1 h-1.5 bg-white/5 rounded-full overflow-hidden">
                      <div className="h-full bg-[#ff2770] animate-pulse" style={{ width: scan.status === 'Running' ? '50%' : '10%' }}></div>
                    </div>
                    <span className="text-[10px] font-bold text-white">{scan.status}</span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-slate-500">No active scans currently running.</p>
            )}
          </div>
          <button 
            onClick={fetchScans}
            disabled={scansLoading}
            className="w-full mt-8 py-3 bg-white/5 border border-white/10 rounded-xl text-xs font-bold uppercase tracking-widest text-slate-400 hover:text-white transition-all flex items-center justify-center gap-2 disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${scansLoading ? 'animate-spin' : ''}`} /> Refresh Scan Queue
          </button>
        </div>
      </div>

      {/* User Management Table */}
      <div className="bg-[#111114] border border-white/5 rounded-3xl overflow-hidden">
        <div className="p-8 border-b border-white/5 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white">User Management</h3>
            <p className="text-sm text-slate-500">Manage organization roles, access levels, and security permissions.</p>
          </div>
          <div className="flex gap-4">
            <div className="relative">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
              <input 
                type="text" 
                placeholder="Filter users..." 
                className="bg-white/5 border border-white/10 rounded-lg py-2 pl-10 pr-4 text-sm focus:outline-none focus:border-[#ff2770]/50 transition-colors"
              />
            </div>
            <button 
              onClick={handleAddUser}
              className="px-4 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2"
            >
              <Plus className="w-4 h-4" /> Add User
            </button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] text-slate-500 uppercase tracking-widest border-b border-white/5">
                <th className="px-8 py-4 font-semibold">User</th>
                <th className="px-8 py-4 font-semibold">Role</th>
                <th className="px-8 py-4 font-semibold">Status</th>
                <th className="px-8 py-4 font-semibold">Last Activity</th>
                <th className="px-8 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-8 py-8 text-center text-sm text-slate-500">
                    Loading users...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-8 py-8 text-center text-sm text-slate-500">
                    No users found.
                  </td>
                </tr>
              ) : (
                users.map((user) => (
                  <tr key={user.id} className="group hover:bg-white/5 transition-colors">
                    <td className="px-8 py-4">
                      <div className="flex items-center gap-3">
                        <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user.email}`} alt={user.displayName} className="w-8 h-8 rounded-full object-cover bg-black" referrerPolicy="no-referrer" />
                        <div>
                          <p className="text-sm font-medium text-white">{user.displayName}</p>
                          <p className="text-[10px] text-slate-500">{user.email}</p>
                        </div>
                      </div>
                    </td>
                  <td className="px-8 py-4">
                    <div className="flex items-center gap-2">
                      {user.role === 'admin' && <ShieldCheck className="w-3 h-3 text-[#ff2770]" />}
                      <select 
                        value={user.role}
                        onChange={(e) => handleUpdateRole(user.id, e.target.value)}
                        className="bg-transparent text-xs text-slate-300 capitalize border-none focus:ring-0 cursor-pointer"
                      >
                        <option value="admin" className="bg-[#080404]">Admin</option>
                        <option value="security analyst" className="bg-[#080404]">Security Analyst</option>
                        <option value="developer" className="bg-[#080404]">Developer</option>
                      </select>
                    </div>
                  </td>
                  <td className="px-8 py-4">
                    <span className="text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-400">
                      Active
                    </span>
                  </td>
                  <td className="px-8 py-4 text-xs text-slate-500">
                    {safeFormatDate(user.createdAt)}
                  </td>
                  <td className="px-8 py-4 text-right">
                    <button 
                      onClick={() => handleDeleteUser(user.id)}
                      className="p-2 text-slate-500 hover:text-red-400 transition-colors"
                      title="Delete User"
                    >
                      <MoreVertical className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              )))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Admin Footer Widgets */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-orange-500/10 flex items-center justify-center text-orange-500">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-white">Storage Warning</h4>
            <p className="text-xs text-slate-500">Log storage at 85% capacity. Cleanup required soon.</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-600" />
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-emerald-500/10 flex items-center justify-center text-emerald-500">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-white">Compliance Guard</h4>
            <p className="text-xs text-slate-500">All nodes currently meeting SOC2 Type II requirements.</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-600" />
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4">
          <div className="w-12 h-12 rounded-2xl bg-[#ff2770]/10 flex items-center justify-center text-[#ff2770]">
            <Cpu className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-white">AI Core Engine</h4>
            <p className="text-xs text-slate-500">Operating at peak efficiency (v4.2.0-stable).</p>
          </div>
          <ChevronRight className="w-4 h-4 text-slate-600" />
        </div>
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}

function Settings({ className }: { className?: string }) {
  return <Cpu className={className} />;
}
