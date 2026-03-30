import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { 
  AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer
} from 'recharts';
import { 
  Activity, ShieldAlert, AlertTriangle, CheckCircle, 
  ArrowUpRight, ArrowDownRight, Zap, Shield,
  Download, MoreHorizontal, BrainCircuit, Cpu
} from 'lucide-react';
import { dataApi } from '../api';
import { Scan } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function Dashboard() {
  const [allScans, setAllScans] = useState<Scan[]>([]);
  const [recentScans, setRecentScans] = useState<Scan[]>([]);
  const [vulnerabilities, setVulnerabilities] = useState<any[]>([]);
  const [toast, setToast] = useState<string | null>(null);
  const [timeRange, setTimeRange] = useState('Last 7 Days');

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const handleExportLogs = () => {
    showToast("Exporting security logs...");
    // Simulate export
    const content = JSON.stringify(allScans, null, 2);
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `security-logs-${new Date().toISOString()}.json`;
    a.click();
  };

  useEffect(() => {
    const fetchDashboardData = async () => {
      try {
        const scans = await dataApi.getScans();
        setAllScans(scans);
        setRecentScans(scans.slice(0, 5));
        
        // Extract vulnerabilities for AI insights
        const vulns: any[] = [];
        scans.forEach(s => {
          if (s.results && Array.isArray(s.results)) {
            s.results.forEach((v, index) => {
              if (v.severity === 'Critical' || v.severity === 'High') {
                vulns.push({
                  ...v,
                  id: `${s.id}-${v.name}-${v.parameter}-${index}`
                });
              }
            });
          }
        });
        setVulnerabilities(vulns.slice(0, 2));
      } catch (err) {
        console.error("Dashboard fetch error:", err);
      }
    };

    fetchDashboardData();
    const interval = setInterval(fetchDashboardData, 30000);
    return () => clearInterval(interval);
  }, []);

  // Calculate stats
  const totalScans = allScans.length;
  const activeScans = allScans.filter(s => s.status === 'Running').length;
  const totalVulns = allScans.reduce((acc, s) => acc + s.severityHits.critical + s.severityHits.high + s.severityHits.medium + s.severityHits.low, 0);
  const criticalIssues = allScans.reduce((acc, s) => acc + s.severityHits.critical, 0);
  
  const stats = [
    { label: 'Active Scans', value: activeScans.toString(), change: '+12%', trend: 'up', icon: Activity, color: 'text-[#ff2770]' },
    { label: 'Vulns Detected', value: totalVulns.toString(), change: '-5.2%', trend: 'down', icon: ShieldAlert, color: 'text-red-400' },
    { label: 'Critical Issues', value: criticalIssues.toString(), change: '+2', trend: 'up', icon: AlertTriangle, color: 'text-orange-400' },
    { label: 'Total Assessments', value: totalScans.toString(), change: '+0.8%', trend: 'up', icon: Shield, color: 'text-emerald-400' },
  ];

  // Prepare chart data (last 7 days)
  const chartData = Array.from({ length: 7 }).map((_, i) => {
    const date = new Date();
    date.setDate(date.getDate() - (6 - i));
    const dayName = date.toLocaleDateString('en-US', { weekday: 'short' });
    const dayScans = allScans.filter(s => {
      const scanDate = new Date(s.timestamp);
      return scanDate.toDateString() === date.toDateString();
    });

    return {
      name: dayName,
      critical: dayScans.reduce((acc, s) => acc + s.severityHits.critical, 0),
      high: dayScans.reduce((acc, s) => acc + s.severityHits.high, 0),
      medium: dayScans.reduce((acc, s) => acc + s.severityHits.medium, 0),
    };
  });

  return (
    <div className="space-y-8 max-w-7xl mx-auto">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Security Command Center</h1>
          <p className="text-slate-500 mt-1">Welcome back, Agent. Your infrastructure status is 94% stable.</p>
        </div>
        <div className="flex gap-4">
          <Link to="/reports" className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm font-medium hover:bg-white/10 transition-all flex items-center gap-2">
            <Download className="w-4 h-4" /> Generate Report
          </Link>
          <Link to="/new-scan" className="px-4 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-[#ff2770]/20">
            <Zap className="w-4 h-4" /> Start New Scan
          </Link>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat, i) => (
          <div key={i} className="bg-[#111114] border border-white/5 p-6 rounded-2xl relative overflow-hidden group hover:border-[#ff2770]/30 transition-all duration-500">
            <div className="flex items-center justify-between mb-4">
              <div className={`p-2 rounded-lg bg-white/5 ${stat.color}`}>
                <stat.icon className="w-5 h-5" />
              </div>
              <div className={`flex items-center gap-1 text-xs font-medium ${stat.trend === 'up' ? 'text-emerald-400' : 'text-red-400'}`}>
                {stat.trend === 'up' ? <ArrowUpRight className="w-3 h-3" /> : <ArrowDownRight className="w-3 h-3" />}
                {stat.change}
              </div>
            </div>
            <p className="text-slate-500 text-sm font-medium">{stat.label}</p>
            <p className="text-2xl font-bold text-white mt-1">{stat.value}</p>
            <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#ff2770]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity"></div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Main Chart */}
        <div className="lg:col-span-2 bg-[#111114] border border-white/5 p-8 rounded-3xl hover:border-[#ff2770]/20 transition-all duration-500">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-bold text-white">Vulnerability Trend</h3>
              <p className="text-sm text-slate-500">7-day overview of detected security flaws</p>
            </div>
            <select 
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-400 focus:outline-none focus:border-[#ff2770]/50"
            >
              <option>Last 7 Days</option>
              <option>Last 30 Days</option>
            </select>
          </div>
          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={chartData}>
                <defs>
                  <linearGradient id="colorCritical" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ef4444" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ef4444" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#f97316" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#f97316" stopOpacity={0}/>
                  </linearGradient>
                  <linearGradient id="colorMedium" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#ff2770" stopOpacity={0.3}/>
                    <stop offset="95%" stopColor="#ff2770" stopOpacity={0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ffffff05" vertical={false} />
                <XAxis dataKey="name" stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <YAxis stroke="#64748b" fontSize={12} tickLine={false} axisLine={false} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#111114', border: '1px solid rgba(255,255,255,0.05)', borderRadius: '12px' }}
                  itemStyle={{ fontSize: '12px' }}
                />
                <Area type="monotone" dataKey="critical" stroke="#ef4444" fillOpacity={1} fill="url(#colorCritical)" strokeWidth={2} />
                <Area type="monotone" dataKey="high" stroke="#f97316" fillOpacity={1} fill="url(#colorHigh)" strokeWidth={2} />
                <Area type="monotone" dataKey="medium" stroke="#ff2770" fillOpacity={1} fill="url(#colorMedium)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* AI Insights Card */}
        <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl flex flex-col hover:border-[#ff2770]/20 transition-all duration-500">
          <div className="flex items-center gap-2 text-[#ff2770] mb-6">
            <BrainCircuit className="w-5 h-5" />
            <h3 className="text-sm font-bold uppercase tracking-widest">AI Insights</h3>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Priority Defense</h2>
          <p className="text-sm text-slate-500 mb-8">Generated actions based on recent telemetry</p>

          <div className="space-y-4 flex-1">
            {vulnerabilities.length > 0 ? vulnerabilities.map((vuln) => (
              <div key={vuln.id} className="p-4 bg-[#ff2770]/5 border border-[#ff2770]/10 rounded-2xl relative group cursor-pointer hover:bg-[#ff2770]/10 transition-all">
                <div className="flex justify-between items-start mb-2">
                  <span className={`px-2 py-0.5 ${vuln.severity === 'Critical' ? 'bg-red-500/20 text-red-500' : 'bg-[#ff2770]/20 text-[#ff2770]'} text-[10px] font-bold rounded uppercase`}>
                    {vuln.severity} Priority
                  </span>
                  <Zap className={`w-4 h-4 ${vuln.severity === 'Critical' ? 'text-red-500' : 'text-[#ff2770]'}`} />
                </div>
                <h4 className="text-sm font-bold text-white mb-1">{vuln.name}</h4>
                <p className="text-xs text-slate-500 leading-relaxed line-clamp-2">{vuln.description}</p>
                <Link to="/vulnerabilities" className="absolute inset-0 z-10" />
              </div>
            )) : (
              <div className="flex flex-col items-center justify-center h-full text-center p-6 border border-dashed border-white/10 rounded-2xl">
                <CheckCircle className="w-8 h-8 text-emerald-500 mb-3" />
                <h4 className="text-sm font-bold text-white">System Secure</h4>
                <p className="text-xs text-slate-500 mt-1">No critical or high priority vulnerabilities detected by AI analysis.</p>
              </div>
            )}
          </div>

          <Link to="/ai-insights" className="w-full mt-8 py-3 bg-gradient-to-r from-[#ff2770] to-[#ff2770]/80 text-white rounded-xl text-sm font-bold shadow-lg shadow-[#ff2770]/20 hover:opacity-90 transition-all text-center block">
            View Full Intelligence Report
          </Link>
        </div>

        {/* Tech Stack Card */}
        <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl flex flex-col hover:border-[#ff2770]/20 transition-all duration-500">
          <div className="flex items-center gap-2 text-emerald-400 mb-6">
            <Cpu className="w-5 h-5" />
            <h3 className="text-sm font-bold uppercase tracking-widest">Asset Profiling</h3>
          </div>
          <h2 className="text-xl font-bold text-white mb-2">Latest Tech Stack</h2>
          <p className="text-sm text-slate-500 mb-8">Technologies identified in the most recent assessment</p>

          <div className="flex flex-wrap gap-2">
            {recentScans[0]?.techStack && recentScans[0].techStack.length > 0 ? (
              recentScans[0].techStack.map((tech, i) => (
                <span key={i} className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-xs font-medium text-slate-300 flex items-center gap-2">
                  <div className="w-1 h-1 rounded-full bg-emerald-400" />
                  {tech}
                </span>
              ))
            ) : (
              <div className="w-full py-8 text-center border border-dashed border-white/10 rounded-2xl">
                <p className="text-xs text-slate-500 italic">No technology data available from recent scans.</p>
              </div>
            )}
          </div>

          <div className="mt-auto pt-8">
            <div className="p-4 bg-white/5 rounded-2xl border border-white/5">
              <div className="flex justify-between items-center mb-2">
                <span className="text-[10px] text-slate-500 uppercase font-bold">Target Reliability</span>
                <span className="text-[10px] text-emerald-400 font-bold">98.2%</span>
              </div>
              <div className="w-full h-1 bg-white/5 rounded-full overflow-hidden">
                <div className="h-full bg-emerald-400 w-[98.2%]" />
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Scans Table */}
      <div className="bg-[#111114] border border-white/5 rounded-3xl overflow-hidden hover:border-[#ff2770]/10 transition-all duration-500">
          <div className="p-8 border-b border-white/5 flex items-center justify-between">
          <div>
            <h3 className="text-lg font-bold text-white">Recent Scan History</h3>
            <p className="text-sm text-slate-500">Live monitoring of security assessments</p>
          </div>
          <button 
            onClick={handleExportLogs}
            className="text-sm text-slate-400 hover:text-white transition-colors flex items-center gap-2"
          >
            Export Logs <Download className="w-4 h-4" />
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] text-slate-500 uppercase tracking-widest border-b border-white/5">
                <th className="px-8 py-4 font-semibold">Target Asset</th>
                <th className="px-8 py-4 font-semibold">Scan Type</th>
                <th className="px-8 py-4 font-semibold">Status</th>
                <th className="px-8 py-4 font-semibold">Timestamp</th>
                <th className="px-8 py-4 font-semibold">Severity Hits</th>
                <th className="px-8 py-4 font-semibold"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {recentScans.length > 0 ? recentScans.map((scan) => (
                <tr key={scan.id} className="group hover:bg-white/5 transition-colors">
                  <td className="px-8 py-4">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-400 group-hover:text-[#ff2770] transition-colors">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-white">{scan.targetUrl}</p>
                        <p className="text-[10px] text-slate-500">SCN-{scan.id.slice(0, 4).toUpperCase()}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-4">
                    <span className="text-xs px-2 py-1 bg-white/5 rounded-md text-slate-400">{scan.scanType}</span>
                  </td>
                  <td className="px-8 py-4">
                    <div className="flex items-center gap-2">
                      <div className={`w-1.5 h-1.5 rounded-full ${scan.status === 'Completed' ? 'bg-emerald-500' : scan.status === 'Running' ? 'bg-[#ff2770] animate-pulse' : 'bg-red-500'}`}></div>
                      <span className="text-xs text-slate-300">{scan.status}</span>
                    </div>
                  </td>
                  <td className="px-8 py-4 text-xs text-slate-500">
                    {formatDistanceToNow(new Date(scan.timestamp), { addSuffix: true })}
                  </td>
                  <td className="px-8 py-4">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5" title="Critical">
                        <div className="w-2 h-2 rounded-full bg-red-500"></div>
                        <span className="text-xs text-white">{scan.severityHits.critical}</span>
                      </div>
                      <div className="flex items-center gap-1.5" title="High">
                        <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                        <span className="text-xs text-white">{scan.severityHits.high}</span>
                      </div>
                      <div className="flex items-center gap-1.5" title="Medium">
                        <div className="w-2 h-2 rounded-full bg-[#ff2770]"></div>
                        <span className="text-xs text-white">{scan.severityHits.medium}</span>
                      </div>
                      <div className="flex items-center gap-1.5" title="Low">
                        <div className="w-2 h-2 rounded-full bg-slate-500"></div>
                        <span className="text-xs text-white">{scan.severityHits.low}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-4 text-right">
                    <div className="relative inline-block text-left">
                      <button 
                        className="p-2 text-slate-500 hover:text-white transition-colors"
                      >
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-8 py-12 text-center">
                    <div className="flex flex-col items-center gap-3">
                      <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-600">
                        <Activity className="w-6 h-6" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">No scans found</p>
                        <p className="text-xs text-slate-500 mt-1">Start your first security assessment to see results here.</p>
                      </div>
                      <Link to="/new-scan" className="mt-2 px-4 py-2 bg-[#ff2770]/10 text-[#ff2770] text-xs font-bold rounded-lg hover:bg-[#ff2770]/20 transition-all">
                        Launch Initial Scan
                      </Link>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="p-4 bg-white/5 text-center">
          <Link to="/scans" className="text-xs text-[#ff2770] font-bold uppercase tracking-widest hover:text-[#ff2770]/80 transition-colors">
            View all {allScans.length} scans
          </Link>
        </div>

        <AnimatePresence>
          {toast && (
            <motion.div
              initial={{ opacity: 0, y: 50 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 50 }}
              className="fixed bottom-8 left-1/2 -translate-x-1/2 px-6 py-3 bg-[#111114] border border-[#ff2770]/30 rounded-2xl shadow-2xl z-50 flex items-center gap-3"
            >
              <div className="w-2 h-2 rounded-full bg-[#ff2770] animate-pulse" />
              <span className="text-sm font-bold text-white tracking-wide">{toast}</span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
