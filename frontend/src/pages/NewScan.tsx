import { useState, useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { 
  Shield, Zap, Globe, Cpu, Terminal, 
  Play, Pause, RotateCcw, Filter, 
  AlertCircle, CheckCircle2, Info, Loader2,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { dataApi } from '../api';

const scanTypes = [
  { id: 'full', label: 'Full Audit (Recommended)', description: 'Comprehensive deep audit of all endpoints and assets.', icon: Shield, maxPages: 50 },
  { id: 'quick', label: 'Quick Scan', description: 'Fast assessment of common vulnerabilities.', icon: Zap, maxPages: 10 },
  { id: 'compliance', label: 'Compliance Check', description: 'Verify adherence to SOC2, HIPAA, and PCI-DSS.', icon: Globe, maxPages: 20 },
  { id: 'db', label: 'Database Scan', description: 'Targeted security probe for database clusters.', icon: Cpu, maxPages: 5 },
];

export default function NewScan() {
  const location = useLocation();
  const [targetUrl, setTargetUrl] = useState('');
  const [selectedType, setSelectedType] = useState('full');
  const [isScanning, setIsScanning] = useState(false);
  const [logs, setLogs] = useState<Array<{ timestamp: string, message: string, type: string, severity?: string }>>([]);
  const [progress, setProgress] = useState(0);
  const [scanResult, setScanResult] = useState<any>(null);
  const consoleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (location.state && location.state.targetUrl) {
      setTargetUrl(location.state.targetUrl);
    }
  }, [location.state]);

  useEffect(() => {
    if (consoleRef.current) {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight;
    }
  }, [logs]);

  const addLog = (message: string, type: string = 'info', severity?: string) => {
    const time = new Date().toLocaleTimeString([], { hour12: false });
    setLogs(prev => [...prev, { timestamp: time, message, type, severity }]);
  };

  const [techStack, setTechStack] = useState<string[]>([]);

  const totalDetected = scanResult?.severityHits 
    ? (scanResult.severityHits.critical || 0) + 
      (scanResult.severityHits.high || 0) + 
      (scanResult.severityHits.medium || 0) + 
      (scanResult.severityHits.low || 0)
    : 0;

  const handleLaunchScan = async () => {
    if (!targetUrl) return;
    
    setIsScanning(true);
    setLogs([]);
    setProgress(0);
    setTechStack([]);
    setScanResult({ severityHits: { critical: 0, high: 0, medium: 0, low: 0 } });

    const selectedScanType = scanTypes.find(t => t.id === selectedType);
    const label = selectedScanType?.label || 'Full Audit';
    const token = localStorage.getItem('token');

    try {
      // 1. Create scan record via API
      const scan = await dataApi.createScan(targetUrl, label);
      const scanId = scan.id;

      // 2. Connect to SSE stream using scanId
      const eventSource = new EventSource(`/api/scans/stream?scanId=${scanId}&token=${token}`);
      
      eventSource.onmessage = (event) => {
        const data = JSON.parse(event.data);
        
        if (data.type === 'log') {
          addLog(data.message, 'info');
        } else if (data.type === 'progress') {
          setProgress(data.progress);
        } else if (data.type === 'finding') {
          setScanResult((prev: any) => {
            const newHits = { ...prev.severityHits };
            const severity = data.finding.severity.toLowerCase();
            if (severity === 'critical') newHits.critical++;
            else if (severity === 'high') newHits.high++;
            else if (severity === 'medium') newHits.medium++;
            else if (severity === 'low') newHits.low++;
            
            return {
              ...prev,
              severityHits: newHits,
              results: [...(prev?.results || []), data.finding]
            };
          });
          addLog(`[!] VULNERABILITY DETECTED: ${data.finding.name} at ${data.finding.endpoint}`, 'finding', data.finding.severity);
        } else if (data.type === 'complete') {
          setScanResult(data);
          setTechStack(data.techStack || []);
          addLog(`Scan complete. ${data.results.length} vulnerabilities detected.`, 'info');
          eventSource.close();
          setIsScanning(false);
        } else if (data.type === 'error') {
          addLog(`[ERROR] ${data.message}`, 'error');
          eventSource.close();
          setIsScanning(false);
        }
      };

      eventSource.onerror = (err) => {
        console.error("SSE Error:", err);
        addLog("[ERROR] Connection to scan engine lost.", 'error');
        eventSource.close();
        setIsScanning(false);
      };

    } catch (err) {
      console.error("Error launching scan:", err);
      addLog("[ERROR] Failed to initialize scan. Please try again.", 'error');
      setIsScanning(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div>
        <div className="flex items-center gap-2 text-slate-500 text-sm mb-2">
          <span>Dashboard</span>
          <span>/</span>
          <span className="text-[#ff2770]">New Scan</span>
        </div>
        <h1 className="text-3xl font-bold text-white tracking-tight">Vulnerability Assessment</h1>
        <p className="text-slate-500 mt-1 max-w-2xl">
          Configure and launch automated security probes. Our AI engine will crawl the target application, identify entry points, and test for 3,000+ known vulnerabilities.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Configuration Panel */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl">
            <div className="flex items-center gap-4 mb-8">
              <div className="w-10 h-10 rounded-xl bg-[#ff2770]/10 flex items-center justify-center border border-[#ff2770]/20">
                <Shield className="w-5 h-5 text-[#ff2770]" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">Scan Configuration</h3>
                <p className="text-xs text-slate-500">Define target and intensity</p>
              </div>
            </div>

            <div className="space-y-6">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Target URL / Host</label>
                <div className="relative">
                  <Globe className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
                  <input 
                    type="text" 
                    value={targetUrl}
                    onChange={(e) => setTargetUrl(e.target.value)}
                    placeholder="https://secure-nexus.enterprise.io"
                    className="w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all"
                  />
                </div>
                <p className="text-[10px] text-slate-500 pl-1">Ensure you have authorization to scan this asset.</p>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider">Scan Intensity Profile</label>
                <div className="space-y-2">
                  {scanTypes.map((type) => (
                    <button
                      key={type.id}
                      onClick={() => setSelectedType(type.id)}
                      className={`w-full text-left p-4 rounded-xl border transition-all flex items-start gap-4 ${
                        selectedType === type.id 
                          ? 'bg-[#ff2770]/5 border-[#ff2770]/30 ring-1 ring-[#ff2770]/20' 
                          : 'bg-white/5 border-white/5 hover:bg-white/10'
                      }`}
                    >
                      <type.icon className={`w-5 h-5 mt-0.5 ${selectedType === type.id ? 'text-[#ff2770]' : 'text-slate-500'}`} />
                      <div>
                        <p className={`text-sm font-bold ${selectedType === type.id ? 'text-white' : 'text-slate-300'}`}>{type.label}</p>
                        <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">{type.description}</p>
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              <button 
                onClick={handleLaunchScan}
                disabled={isScanning || !targetUrl}
                className="w-full bg-[#ff2770] hover:bg-[#ff2770]/80 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold py-4 rounded-xl transition-all shadow-lg shadow-[#ff2770]/20 flex items-center justify-center gap-3 group"
              >
                {isScanning ? <Loader2 className="w-5 h-5 animate-spin" /> : <Play className="w-5 h-5 fill-current" />}
                {isScanning ? 'Scanning Target...' : 'Launch Security Scan'}
              </button>
            </div>
          </div>

          <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4">
            <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isScanning ? 'bg-emerald-500/10 text-emerald-500' : 'bg-slate-500/10 text-slate-500'}`}>
              <Activity className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-white">
                {isScanning ? 'Auto-Optimize Active' : 'Auto-Optimize Ready'}
              </h4>
              <p className="text-xs text-slate-500">
                {isScanning 
                  ? 'Engine detected active scan. Scan speed throttled to maintain infrastructure stability.' 
                  : 'Engine is idle. Ready to optimize concurrent scans.'}
              </p>
            </div>
          </div>

          {techStack.length > 0 && (
            <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl">
              <h4 className="text-xs font-bold text-slate-500 uppercase tracking-widest mb-4">Detected Tech Stack</h4>
              <div className="flex flex-wrap gap-2">
                {techStack.map((tech, i) => (
                  <span key={i} className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold text-white uppercase tracking-wider">
                    {tech}
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Live Console */}
        <div className="lg:col-span-8 space-y-6">
          <div className="bg-[#0a0a0c] border border-white/5 rounded-3xl overflow-hidden flex flex-col h-[600px] shadow-2xl">
            <div className="bg-[#111114] px-6 py-4 flex items-center justify-between border-b border-white/5">
              <div className="flex items-center gap-4">
                <div className="w-3 h-3 rounded-full bg-red-500"></div>
                <div className="w-3 h-3 rounded-full bg-yellow-500"></div>
                <div className="w-3 h-3 rounded-full bg-green-500"></div>
                <div className="ml-4 flex items-center gap-2">
                  <Terminal className="w-4 h-4 text-slate-500" />
                  <span className="text-xs font-mono text-slate-400">LIVE_SCAN_CONSOLE</span>
                </div>
              </div>
              <div className="flex items-center gap-4">
                <span className={`text-[10px] font-bold uppercase tracking-widest px-2 py-0.5 rounded ${isScanning ? 'bg-emerald-500/20 text-emerald-400' : 'bg-slate-500/20 text-slate-400'}`}>
                  {isScanning ? 'Engine_Active' : 'Engine_Idle'}
                </span>
                <div className="flex items-center gap-2">
                  <div className={`w-1.5 h-1.5 rounded-full ${isScanning ? 'bg-emerald-500 animate-pulse' : 'bg-slate-500'}`}></div>
                  <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Streaming</span>
                </div>
              </div>
            </div>

            <div 
              ref={consoleRef}
              className="flex-1 p-6 font-mono text-xs overflow-y-auto custom-scrollbar space-y-1.5"
            >
              {logs.length === 0 && !isScanning && (
                <div className="h-full flex flex-col items-center justify-center text-slate-600 space-y-4">
                  <Terminal className="w-12 h-12 opacity-20" />
                  <p className="text-sm">Waiting for scan initiation...</p>
                </div>
              )}
              {logs.map((log, i) => {
                let colorClass = 'text-slate-400';
                if (log.type === 'error') colorClass = 'text-red-400 font-bold';
                else if (log.type === 'finding') {
                  const sev = log.severity?.toLowerCase();
                  if (sev === 'critical') colorClass = 'text-red-500 font-bold';
                  else if (sev === 'high') colorClass = 'text-orange-500 font-bold';
                  else if (sev === 'medium') colorClass = 'text-yellow-500 font-bold';
                  else if (sev === 'low') colorClass = 'text-blue-400 font-bold';
                  else colorClass = 'text-emerald-400 font-bold';
                }

                return (
                  <div key={i} className={cn("transition-all duration-300", colorClass)}>
                    [{log.timestamp}] {log.message}
                  </div>
                );
              })}
              {isScanning && (
                <div className="text-[#ff2770] animate-pulse">_</div>
              )}
            </div>

            <div className="bg-[#111114] px-8 py-6 border-t border-white/5">
              <div className="flex items-center justify-between mb-4">
                <div className="flex gap-8">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Requests</p>
                    <p className="text-sm font-mono text-white">1,242 / sec</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Threads</p>
                    <p className="text-sm font-mono text-white">16 Active</p>
                  </div>
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Detected</p>
                    <p className="text-sm font-mono text-red-400">{totalDetected} Vulnerabilities</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Elapsed</p>
                  <p className="text-sm font-mono text-white">00:12:45.33</p>
                </div>
              </div>
              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                <motion.div 
                  initial={{ width: 0 }}
                  animate={{ width: `${progress}%` }}
                  className="h-full bg-[#ff2770] shadow-[0_0_10px_rgba(255,39,112,0.5)]"
                ></motion.div>
              </div>
            </div>
          </div>

          {/* Scan Status Summary */}
          <div className="grid grid-cols-3 gap-6">
            <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl">
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Current Phase</p>
              <h4 className="text-lg font-bold text-white">{isScanning ? 'Payload Execution' : 'Idle'}</h4>
              <div className="mt-4 w-full h-1 bg-white/5 rounded-full overflow-hidden">
                <div className="w-2/3 h-full bg-[#ff2770]"></div>
              </div>
            </div>
            <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl">
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Risk Level</p>
              <div className="flex items-center gap-2">
                <div className={`w-2 h-2 rounded-full ${totalDetected > 0 ? 'bg-red-500' : 'bg-emerald-500'}`}></div>
                <h4 className="text-lg font-bold text-white">
                  {totalDetected > 0 ? 'High' : 'Low'} ({totalDetected} CVEs)
                </h4>
              </div>
              <button className="mt-2 text-[10px] text-[#ff2770] font-bold uppercase hover:underline">View details in Results screen →</button>
            </div>
            <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl">
              <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">API Health</p>
              <h4 className="text-lg font-bold text-emerald-400">Optimal (12ms)</h4>
              <div className="mt-4 flex gap-1">
                {[1,2,3,4,5,6,7,8].map(i => (
                  <div key={i} className={`flex-1 h-3 rounded-sm ${i > 6 ? 'bg-white/10' : 'bg-emerald-500/40'}`}></div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
