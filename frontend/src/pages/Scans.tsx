import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { dataApi } from '../api';
import { Scan } from '../types';
import { 
  Search, Filter, Download, Shield, Clock,
  CheckCircle2, AlertCircle, RefreshCw, Trash2,
  Play, MoreVertical, X
} from 'lucide-react';
import { format } from 'date-fns';
import { motion, AnimatePresence } from 'motion/react';

export default function Scans() {
  const [scans, setScans] = useState<Scan[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(true);
  const [activeMenu, setActiveMenu] = useState<string | null>(null);
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [selectedLogs, setSelectedLogs] = useState<string[] | null>(null);
  const navigate = useNavigate();

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const handleExportCSV = () => {
    showToast("Exporting scan history to CSV...");
    const headers = "ID,Target,Type,Status,Critical,High,Date\n";
    const rows = scans.map(s => `${s.id},${s.targetUrl},${s.scanType},${s.status},${s.severityHits?.critical || 0},${s.severityHits?.high || 0},${s.timestamp}`).join("\n");
    const blob = new Blob([headers + rows], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `scan-history-${new Date().toISOString()}.csv`;
    a.click();
  };

  useEffect(() => {
    const fetchScans = async () => {
      try {
        const data = await dataApi.getScans();
        setScans(data);
        setLoading(false);
      } catch (err) {
        console.error("Fetch scans error:", err);
        setLoading(false);
      }
    };

    fetchScans();
    const interval = setInterval(fetchScans, 30000);
    return () => clearInterval(interval);
  }, []);

  const filteredScans = scans.filter(s => 
    s.targetUrl.toLowerCase().includes(searchTerm.toLowerCase()) ||
    s.scanType.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const handleViewReport = (scanId: string) => {
    navigate(`/vulnerabilities?scanId=${scanId}`);
  };

  const handleDeleteScan = async (scanId: string) => {
    if (window.confirm('Are you sure you want to delete this scan? This will also delete all associated vulnerabilities.')) {
      try {
        await dataApi.deleteScan(scanId);
        setActiveMenu(null);
        showToast("Scan deleted successfully.");
        // Refresh scans
        const data = await dataApi.getScans();
        setScans(data);
      } catch (err) {
        console.error("Delete scan error:", err);
        alert('Failed to delete scan. Please try again.');
      }
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Scan History</h1>
          <p className="text-sm text-slate-500 mt-1">A comprehensive log of all security assessments performed.</p>
        </div>
        <button 
          onClick={handleExportCSV}
          className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm font-medium hover:bg-white/10 transition-all flex items-center gap-2"
        >
          <Download className="w-4 h-4" /> Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="bg-[#111114] border border-white/5 p-4 rounded-2xl flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[300px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input 
            type="text" 
            placeholder="Search scans by target or type..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all"
          />
        </div>
        <div className="relative">
          <button 
            onClick={() => setShowFilterMenu(!showFilterMenu)}
            className={cn(
              "p-2.5 bg-white/5 border border-white/10 rounded-xl text-slate-400 hover:text-white transition-all",
              showFilterMenu && "border-[#ff2770] text-[#ff2770]"
            )}
          >
            <Filter className="w-5 h-5" />
          </button>
          
          <AnimatePresence>
            {showFilterMenu && (
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 10 }}
                className="absolute right-0 mt-2 w-48 bg-[#111114] border border-white/10 rounded-xl shadow-2xl z-40 p-2"
              >
                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest p-2">Status</p>
                <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">All Statuses</button>
                <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Completed</button>
                <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Running</button>
                <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Failed</button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Scans Table */}
      <div className="bg-[#111114] border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] text-slate-500 uppercase tracking-widest border-b border-white/5">
                <th className="px-8 py-4 font-semibold">Target Asset</th>
                <th className="px-8 py-4 font-semibold">Scan Type</th>
                <th className="px-8 py-4 font-semibold">Status</th>
                <th className="px-8 py-4 font-semibold">Findings</th>
                <th className="px-8 py-4 font-semibold">Date</th>
                <th className="px-8 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {loading ? (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center">
                    <RefreshCw className="w-8 h-8 text-[#ff2770] animate-spin mx-auto mb-4" />
                    <p className="text-sm text-slate-500">Loading scan history...</p>
                  </td>
                </tr>
              ) : filteredScans.length > 0 ? filteredScans.map((scan) => (
                <tr key={scan.id} className="group hover:bg-white/5 transition-colors">
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className="w-8 h-8 rounded-lg bg-white/5 flex items-center justify-center text-slate-400 group-hover:text-[#ff2770] transition-colors">
                        <Shield className="w-4 h-4" />
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">{scan.targetUrl}</p>
                        <p className="text-[10px] text-slate-500 font-mono">ID: {scan.id.slice(0, 8).toUpperCase()}</p>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className="text-xs text-slate-300">{scan.scanType}</span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2">
                      {scan.status === 'Completed' ? (
                        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                      ) : scan.status === 'Failed' ? (
                        <AlertCircle className="w-3 h-3 text-red-500" />
                      ) : (
                        <Clock className="w-3 h-3 text-orange-500" />
                      )}
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest",
                        scan.status === 'Completed' ? 'text-emerald-500' : 
                        scan.status === 'Failed' ? 'text-red-500' : 'text-orange-500'
                      )}>
                        {scan.status}
                      </span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-4">
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-red-500"></div>
                        <span className="text-xs font-bold text-white">{scan.severityHits?.critical || 0}</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <div className="w-1.5 h-1.5 rounded-full bg-orange-500"></div>
                        <span className="text-xs font-bold text-white">{scan.severityHits?.high || 0}</span>
                      </div>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <p className="text-xs text-slate-400">{format(new Date(scan.timestamp), 'MMM dd, yyyy')}</p>
                    <p className="text-[10px] text-slate-600">{format(new Date(scan.timestamp), 'HH:mm:ss')}</p>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-2 relative">
                      <button 
                        onClick={() => handleViewReport(scan.id)}
                        className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                      >
                        View Report
                      </button>
                      <button 
                        onClick={() => setSelectedLogs(scan.logs)}
                        className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                      >
                        Logs
                      </button>
                      <button 
                        onClick={() => setActiveMenu(activeMenu === scan.id ? null : scan.id)}
                        className="p-1.5 text-slate-500 hover:text-white transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {activeMenu === scan.id && (
                        <div className="absolute right-0 top-full mt-2 w-48 bg-[#1a1a1e] border border-white/10 rounded-xl shadow-2xl z-50 py-2 overflow-hidden">
                          <button 
                            onClick={() => navigate('/new-scan', { state: { targetUrl: scan.targetUrl } })}
                            className="w-full px-4 py-2 text-left text-xs text-slate-300 hover:bg-white/5 flex items-center gap-3"
                          >
                            <Play className="w-3 h-3" /> Re-run Scan
                          </button>
                          <button 
                            onClick={() => handleDeleteScan(scan.id)}
                            className="w-full px-4 py-2 text-left text-xs text-red-400 hover:bg-red-500/10 flex items-center gap-3"
                          >
                            <Trash2 className="w-3 h-3" /> Delete Scan
                          </button>
                        </div>
                      )}
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={6} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4 text-slate-600">
                      <Shield className="w-12 h-12 opacity-20" />
                      <p className="text-sm">No scans found.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {selectedLogs && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-2xl bg-[#111114] border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[80vh]"
            >
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
                <h2 className="text-lg font-bold text-white">Scan Logs</h2>
                <button 
                  onClick={() => setSelectedLogs(null)}
                  className="p-2 hover:bg-white/10 rounded-xl transition-all text-slate-500 hover:text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 font-mono text-xs text-slate-400 space-y-2 custom-scrollbar">
                {selectedLogs.map((log, i) => <div key={i}>{log}</div>)}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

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
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
