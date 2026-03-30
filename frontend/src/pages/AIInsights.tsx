import { useState, useEffect } from 'react';
import { 
  BrainCircuit, Zap, Shield, Lock, 
  ArrowUpRight, ArrowDownRight, TrendingUp,
  AlertCircle, CheckCircle2, RefreshCw,
  Clock, Activity, Target, Download, Info
} from 'lucide-react';
import { motion } from 'motion/react';
import { getPredictiveInsights } from '../services/geminiService';

export default function AIInsights() {
  const [loading, setLoading] = useState(false);
  const [insights, setInsights] = useState<any>(null);

  const fetchInsights = async () => {
    setLoading(true);
    try {
      const data = await getPredictiveInsights({ scans: 124, vulns: 842, critical: 18 });
      setInsights(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchInsights();
  }, []);

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">AI Predictive Insights</h1>
          <p className="text-sm text-slate-500 mt-1">Our neural models have analyzed 1.2M historical data points across your fleet to predict future risk vectors.</p>
        </div>
        <div className="flex gap-4">
          <span className="px-3 py-2 bg-white/5 border border-white/10 rounded-lg text-[10px] font-bold uppercase tracking-widest text-slate-400 flex items-center">
            Model Version v4.2.0-LTS
          </span>
          <button 
            onClick={fetchInsights}
            disabled={loading}
            className="px-4 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-[#ff2770]/20 disabled:opacity-50"
          >
            {loading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <BrainCircuit className="w-4 h-4" />}
            Generate New Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Risk Index Card */}
        <div className="lg:col-span-4 bg-[#111114] border border-white/5 p-8 rounded-3xl flex flex-col items-center text-center">
          <div className="flex items-center gap-2 text-[#ff2770] mb-8">
            <TrendingUp className="w-5 h-5" />
            <h3 className="text-sm font-bold uppercase tracking-widest">Current Threat Posture</h3>
          </div>
          
          <div className="relative w-48 h-48 mb-8">
            <svg className="w-full h-full transform -rotate-90">
              <circle cx="96" cy="96" r="88" stroke="currentColor" strokeWidth="12" fill="transparent" className="text-white/5" />
              <circle 
                cx="96" 
                cy="96" 
                r="88" 
                stroke="currentColor" 
                strokeWidth="12" 
                fill="transparent" 
                strokeDasharray={552.92}
                strokeDashoffset={552.92 * (1 - 0.72)}
                strokeLinecap="round"
                className="text-[#ff2770] drop-shadow-[0_0_10px_rgba(255,39,112,0.5)]" 
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-5xl font-bold text-white">72</span>
              <span className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mt-1">Global Risk Index</span>
            </div>
          </div>
          
          <div className="px-4 py-1.5 bg-red-500/10 border border-red-500/20 rounded-full text-red-400 text-xs font-bold uppercase tracking-widest mb-8">
            High Exposure
          </div>

          <div className="grid grid-cols-2 gap-8 w-full pt-8 border-t border-white/5">
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Assets Scanned</p>
              <p className="text-xl font-bold text-white">1,248</p>
            </div>
            <div>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest mb-1">Threats Blocked</p>
              <p className="text-xl font-bold text-white">342</p>
            </div>
          </div>
        </div>

        {/* Predictive Trend Card */}
        <div className="lg:col-span-8 bg-[#111114] border border-white/5 p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-bold text-white">Predictive Risk Trend</h3>
              <p className="text-sm text-slate-500">Historical exposure vs AI-forecasted risk levels</p>
            </div>
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#ff2770]"></div>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Historical</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-[#ff2770]/30 border border-[#ff2770]/50"></div>
                <span className="text-[10px] font-bold text-slate-500 uppercase">Forecasted</span>
              </div>
            </div>
          </div>
          
          <div className="h-[300px] w-full relative">
            <svg className="w-full h-full" viewBox="0 0 800 300">
              <path 
                d="M0,250 Q100,220 200,180 T400,150 T600,120 T800,100" 
                fill="none" 
                stroke="#ff2770" 
                strokeWidth="3" 
                className="drop-shadow-[0_0_10px_rgba(255,39,112,0.5)]"
              />
              <path 
                d="M0,250 Q100,220 200,180 T400,150 L400,300 L0,300 Z" 
                fill="url(#grad1)" 
              />
              <path 
                d="M400,150 T600,120 T800,100 L800,300 L400,300 Z" 
                fill="url(#grad2)" 
              />
              <defs>
                <linearGradient id="grad1" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style={{ stopColor: '#ff2770', stopOpacity: 0.2 }} />
                  <stop offset="100%" style={{ stopColor: '#ff2770', stopOpacity: 0 }} />
                </linearGradient>
                <linearGradient id="grad2" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" style={{ stopColor: '#ff2770', stopOpacity: 0.1 }} />
                  <stop offset="100%" style={{ stopColor: '#ff2770', stopOpacity: 0 }} />
                </linearGradient>
              </defs>
              <line x1="400" y1="0" x2="400" y2="300" stroke="#ffffff10" strokeDasharray="4" />
            </svg>
            <div className="absolute top-0 left-[400px] -translate-x-1/2 bg-[#ff2770] text-white text-[10px] font-bold px-2 py-1 rounded">NOW</div>
          </div>
          
          <div className="flex justify-between mt-4 text-[10px] text-slate-500 uppercase tracking-widest font-bold">
            <span>Jan</span>
            <span>Feb</span>
            <span>Mar</span>
            <span>Apr</span>
            <span>May</span>
            <span>Jun</span>
            <span>Jul</span>
            <span>Aug</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Risk Decomposition */}
        <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Risk Decomposition</h3>
            <Info className="w-4 h-4 text-slate-600" />
          </div>
          <div className="space-y-6">
            {[
              { label: 'Broken Access Control', value: 88, color: 'bg-[#ff2770]' },
              { label: 'Cryptographic Failures', value: 64, color: 'bg-purple-500' },
              { label: 'Injection Vulnerabilities', value: 45, color: 'bg-blue-500' },
              { label: 'Insecure Design', value: 32, color: 'bg-slate-500' },
            ].map((item, i) => (
              <div key={i} className="space-y-2">
                <div className="flex justify-between text-xs font-bold">
                  <span className="text-slate-300">{item.label}</span>
                  <span className="text-white">{item.value}%</span>
                </div>
                <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                  <motion.div 
                    initial={{ width: 0 }}
                    animate={{ width: `${item.value}%` }}
                    className={cn("h-full rounded-full", item.color)}
                  ></motion.div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Recommendations Engine */}
        <div className="lg:col-span-2 bg-[#111114] border border-white/5 p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#ff2770]/10 flex items-center justify-center text-[#ff2770]">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-sm font-bold text-white">AI Recommendations Engine</h3>
                <p className="text-xs text-slate-500">Powered by NeuroScanner™ v4.2</p>
              </div>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-red-400">3 Critical</p>
              <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Actions Required</p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { title: 'Patch CVE-2024-21589 in Core Engine', priority: 'Critical Priority', impact: '92% Risk Reduction', color: 'text-red-400', bg: 'bg-red-500/5', border: 'border-red-500/20' },
              { title: 'Enable MFA for Admin Access', priority: 'High Priority', impact: '75% Security Lift', color: 'text-orange-400', bg: 'bg-orange-500/5', border: 'border-orange-500/20' },
              { title: 'Update TLS Configuration on Edge', priority: 'Medium Priority', impact: '40% Privacy Gain', color: 'text-[#ff2770]', bg: 'bg-[#ff2770]/5', border: 'border-[#ff2770]/20' },
            ].map((rec, i) => (
              <div key={i} className={cn("p-6 rounded-2xl border flex flex-col h-full group cursor-pointer transition-all hover:scale-[1.02]", rec.bg, rec.border)}>
                <div className="flex justify-between items-start mb-4">
                  <span className={cn("text-[10px] font-bold uppercase tracking-widest", rec.color)}>{rec.priority}</span>
                  <Zap className={cn("w-4 h-4", rec.color)} />
                </div>
                <h4 className="text-sm font-bold text-white mb-4 flex-1">{rec.title}</h4>
                <div className="flex items-center justify-between mt-4">
                  <div>
                    <p className="text-[10px] text-slate-500 uppercase font-bold mb-1">Impact</p>
                    <p className={cn("text-xs font-bold", rec.color)}>{rec.impact}</p>
                  </div>
                  <button className="text-xs font-bold text-white hover:underline flex items-center gap-1">
                    Remediate Now <ArrowUpRight className="w-3 h-3" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="mt-8 pt-8 border-t border-white/5 flex items-center justify-center gap-4 text-slate-500 text-xs">
            <Clock className="w-4 h-4" />
            <span>View Remediation History</span>
            <span className="text-white font-bold">42 patches successfully applied in the last 30 days.</span>
          </div>
        </div>
      </div>

      {/* Bottom Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
        <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4 group cursor-pointer hover:bg-white/5 transition-all">
          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 group-hover:text-[#ff2770] transition-colors">
            <Activity className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-white">Auto-Healing Active</h4>
            <p className="text-xs text-slate-500">3 nodes currently being patched.</p>
          </div>
          <button className="px-3 py-1.5 bg-white/5 rounded-lg text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-white transition-all">Settings</button>
        </div>

        <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4 group cursor-pointer hover:bg-white/5 transition-all">
          <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 group-hover:text-[#ff2770] transition-colors">
            <Target className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-white">Infrastructure Drift</h4>
            <p className="text-xs text-slate-500">Minor inconsistencies detected in Kubernetes config.</p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-white transition-colors" />
        </div>

        <div className="bg-[#111114] border border-white/5 p-6 rounded-3xl flex items-center gap-4 group cursor-pointer hover:bg-white/5 transition-all">
          <div className="w-12 h-12 rounded-2xl bg-red-500/10 flex items-center justify-center text-red-500">
            <AlertCircle className="w-6 h-6" />
          </div>
          <div className="flex-1">
            <h4 className="text-sm font-bold text-white">Anomalous Traffic</h4>
            <p className="text-xs text-slate-500">Spike in SSH attempts from unknown subnet.</p>
          </div>
          <ArrowUpRight className="w-4 h-4 text-slate-600 group-hover:text-white transition-colors" />
        </div>
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}
