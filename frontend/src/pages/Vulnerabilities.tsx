import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { onAuthStateChanged, auth, db, collection, query, orderBy, onSnapshot, where } from '../firebase';
import { Vulnerability } from '../types';
import { 
  ShieldAlert, Shield, AlertTriangle, Info, 
  Search, Filter, Download, ExternalLink,
  ChevronRight, MoreVertical, X, CheckCircle2,
  Terminal, Bug, Lightbulb, Target, Zap
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { dataApi } from '../api';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';

const severityColors = {
  Critical: 'bg-red-500/20 text-red-400 border-red-500/30',
  High: 'bg-orange-500/20 text-orange-400 border-orange-500/30',
  Medium: 'bg-[#ff2770]/20 text-[#ff2770] border-[#ff2770]/30',
  Low: 'bg-slate-500/20 text-slate-400 border-slate-500/30',
};

export default function Vulnerabilities() {
  const [vulnerabilities, setVulnerabilities] = useState<Vulnerability[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedSeverity, setSelectedSeverity] = useState<string | null>(null);
  const [selectedVuln, setSelectedVuln] = useState<Vulnerability | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [searchParams] = useSearchParams();
  const scanIdFilter = searchParams.get('scanId');

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const handleExportReport = () => {
    showToast("Generating vulnerability report...");
    
    try {
      const doc = new jsPDF();
      const primaryColor = [255, 39, 112]; // #ff2770
      const secondaryColor = [17, 17, 20]; // Dark background
      
      // Filter for important vulnerabilities (Critical, High, Medium)
      const importantVulns = vulnerabilities.filter(v => ['Critical', 'High', 'Medium'].includes(v.severity));
      
      // --- Header ---
      doc.setFillColor(secondaryColor[0], secondaryColor[1], secondaryColor[2]);
      doc.rect(0, 0, 210, 40, 'F');
      
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(24);
      doc.setFont('helvetica', 'bold');
      doc.text('AutoVuln-AI', 14, 25);
      
      doc.setFontSize(10);
      doc.setFont('helvetica', 'normal');
      doc.text('SECURITY ASSESSMENT REPORT', 14, 32);
      
      // --- Title & Target ---
      doc.setTextColor(0, 0, 0);
      doc.setFontSize(22);
      doc.setFont('helvetica', 'bold');
      doc.text('Vulnerability Scan Report', 14, 55);
      
      doc.setFontSize(12);
      doc.setTextColor(100, 100, 100);
      doc.text(`Generated: ${new Date().toLocaleString()}`, 14, 65);
      
      // --- Summary Section ---
      doc.setDrawColor(230, 230, 230);
      doc.line(14, 75, 196, 75);
      
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.text('Executive Summary', 14, 85);
      
      const criticalCount = vulnerabilities.filter(v => v.severity === 'Critical').length;
      const highCount = vulnerabilities.filter(v => v.severity === 'High').length;
      const mediumCount = vulnerabilities.filter(v => v.severity === 'Medium').length;
      const lowCount = vulnerabilities.filter(v => v.severity === 'Low').length;

      // Risk Ratings Chart
      doc.setFontSize(10);
      doc.setTextColor(100, 100, 100);
      doc.text('Risk Ratings:', 14, 95);
      
      const ratings = [
        { label: 'Critical', count: criticalCount, color: [220, 38, 38] },
        { label: 'High', count: highCount, color: [255, 39, 112] },
        { label: 'Medium', count: mediumCount, color: [249, 115, 22] },
        { label: 'Low', count: lowCount, color: [16, 185, 129] }
      ];
      
      ratings.forEach((r, i) => {
        doc.setFillColor(240, 240, 240);
        doc.rect(40, 91 + (i * 6), 100, 4, 'F');
        
        const total = Math.max(vulnerabilities.length, 1);
        const width = Math.min(100, (r.count / total) * 100);
        if (width > 0) {
          doc.setFillColor(r.color[0], r.color[1], r.color[2]);
          doc.rect(40, 91 + (i * 6), width, 4, 'F');
        }
        
        doc.setFontSize(8);
        doc.setTextColor(100, 100, 100);
        doc.text(`${r.label}: ${r.count}`, 145, 94.5 + (i * 6));
      });
      
      // --- Findings Section ---
      doc.setFontSize(14);
      doc.setTextColor(0, 0, 0);
      doc.setFont('helvetica', 'bold');
      doc.text('Actionable Findings', 14, 130);
      
      if (importantVulns.length > 0) {
        let yOffset = 140;
        importantVulns.forEach((finding, fIndex) => {
          if (yOffset > 250) {
            doc.addPage();
            yOffset = 20;
          }
          
          doc.setFontSize(11);
          const titleColor = finding.severity === 'Critical' ? [220, 38, 38] : 
                             finding.severity === 'High' ? [255, 39, 112] : [249, 115, 22];
          doc.setTextColor(titleColor[0], titleColor[1], titleColor[2]);
          doc.text(`${fIndex + 1}. ${finding.name}`, 14, yOffset);
          
          autoTable(doc, {
            startY: yOffset + 5,
            head: [['Severity', 'Endpoint', 'CVSS']],
            body: [[finding.severity, finding.endpoint, finding.cvssBase || 'N/A']],
            theme: 'striped',
            headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0] },
            margin: { left: 14, right: 14 },
          });
          
          doc.setFontSize(9);
          doc.setTextColor(100, 100, 100);
          doc.setFont('helvetica', 'normal');
          const descLines = doc.splitTextToSize(`Description: ${finding.description}`, 180);
          doc.text(descLines, 14, (doc as any).lastAutoTable.finalY + 10);
          
          let currentY = (doc as any).lastAutoTable.finalY + 10 + (descLines.length * 4);

          if (finding.reasoning) {
            const reasoningLines = doc.splitTextToSize(`Reasoning: ${finding.reasoning}`, 180);
            doc.text(reasoningLines, 14, currentY);
            currentY += (reasoningLines.length * 4);
          }

          doc.setTextColor(0, 0, 0);
          doc.setFont('helvetica', 'bold');
          doc.text('Remediation:', 14, currentY + 5);
          doc.setFont('helvetica', 'normal');
          doc.setTextColor(100, 100, 100);
          const remLines = doc.splitTextToSize(finding.remediation, 180);
          doc.text(remLines, 14, currentY + 10);
          
          yOffset = currentY + 10 + (remLines.length * 4) + 10;
        });
      } else {
        doc.setFontSize(10);
        doc.setTextColor(150, 150, 150);
        doc.text('No critical, high, or medium vulnerabilities found.', 14, 140);
      }
      
      // --- Footer ---
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Page ${i} of ${pageCount}`, 105, 285, { align: 'center' });
        doc.text('Confidential - AutoVuln-AI Security', 14, 285);
      }

      doc.save(`Vulnerability_Report_${new Date().toISOString().split('T')[0]}.pdf`);
      showToast("Report downloaded successfully");
    } catch (error) {
      console.error('PDF Generation Error:', error);
      showToast("Failed to generate report");
    }
  };

  const handleGenerateTicket = () => {
    showToast(`Creating Jira ticket for ${selectedVuln?.name}...`);
    setTimeout(() => {
      showToast("Ticket created: VULN-2024-084");
    }, 1000);
  };

  useEffect(() => {
    const fetchVulnerabilities = async () => {
      try {
        const data = await dataApi.getVulnerabilities();
        setVulnerabilities(data);
        setLoading(false);
      } catch (err) {
        console.error("Fetch vulnerabilities error:", err);
        setLoading(false);
      }
    };

    fetchVulnerabilities();
    // Refresh every 30 seconds for real-time feel
    const interval = setInterval(fetchVulnerabilities, 30000);
    return () => clearInterval(interval);
  }, []);

  const [isExploiting, setIsExploiting] = useState(false);

  const handleExploit = async (vuln: any) => {
    setIsExploiting(true);
    try {
      const res = await fetch(`/api/vulnerabilities/${vuln.id}/exploit`, {
        method: 'POST',
        headers: { 'Authorization': `Bearer ${localStorage.getItem('token')}` }
      });
      const data = await res.json();
      if (data.success) {
        showToast("Exploitation successful! Evidence captured.");
        // Refresh the selected vuln to show exploit result
        setSelectedVuln({ ...vuln, exploitResult: data.exploitResult, exploitStatus: 'Success' });
      } else {
        showToast("Exploitation failed or not possible for this target.");
      }
    } catch (e) {
      showToast("Error during exploitation attempt.");
    } finally {
      setIsExploiting(false);
    }
  };

  const filteredVulns = vulnerabilities.filter(v => {
    const matchesSearch = v.name.toLowerCase().includes(searchTerm.toLowerCase()) || v.endpoint.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesSeverity = !selectedSeverity || v.severity === selectedSeverity;
    const matchesScanId = !scanIdFilter || v.scanId === scanIdFilter;
    return matchesSearch && matchesSeverity && matchesScanId;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Vulnerability Grid</h1>
          <p className="text-sm text-slate-500 mt-1">Real-time threat detection from automated engines.</p>
        </div>
        <button 
          onClick={handleExportReport}
          className="px-4 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-[#ff2770]/20"
        >
          <Download className="w-4 h-4" /> Export Report (PDF)
        </button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Total Findings</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-white">{vulnerabilities.length}</h4>
            <Shield className="w-5 h-5 text-[#ff2770]" />
          </div>
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Critical Issues</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-red-400">{vulnerabilities.filter(v => v.severity === 'Critical').length}</h4>
            <ShieldAlert className="w-5 h-5 text-red-500" />
          </div>
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">High Severity</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-orange-400">{vulnerabilities.filter(v => v.severity === 'High').length}</h4>
            <AlertTriangle className="w-5 h-5 text-orange-500" />
          </div>
        </div>
        <div className="bg-[#111114] border border-white/5 p-6 rounded-2xl">
          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-2">Success Rate</p>
          <div className="flex items-center justify-between">
            <h4 className="text-2xl font-bold text-emerald-400">94.2%</h4>
            <Info className="w-5 h-5 text-emerald-500" />
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-[#111114] border border-white/5 p-4 rounded-2xl flex flex-wrap items-center gap-4">
        <div className="relative flex-1 min-w-[300px]">
          <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
          <input 
            type="text" 
            placeholder="Search vulnerabilities..." 
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full bg-white/5 border border-white/10 rounded-xl py-2.5 pl-12 pr-4 text-sm text-white focus:outline-none focus:border-[#ff2770]/50 transition-all"
          />
        </div>
        <div className="flex gap-2">
          {['Critical', 'High', 'Medium', 'Low'].map(sev => (
            <button
              key={sev}
              onClick={() => setSelectedSeverity(selectedSeverity === sev ? null : sev)}
              className={cn(
                "px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider border transition-all",
                selectedSeverity === sev 
                  ? "bg-[#ff2770]/20 border-[#ff2770]/40 text-[#ff2770]" 
                  : "bg-white/5 border-white/10 text-slate-500 hover:bg-white/10"
              )}
            >
              {sev}
            </button>
          ))}
        </div>
      </div>

      {/* Vulnerability Table */}
      <div className="bg-[#111114] border border-white/5 rounded-3xl overflow-hidden shadow-2xl">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="text-[10px] text-slate-500 uppercase tracking-widest border-b border-white/5">
                <th className="px-8 py-4 font-semibold">Vulnerability Name</th>
                <th className="px-8 py-4 font-semibold">Endpoint / Asset</th>
                <th className="px-8 py-4 font-semibold">Severity</th>
                <th className="px-8 py-4 font-semibold">CVSS Base</th>
                <th className="px-8 py-4 font-semibold text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5">
              {filteredVulns.length > 0 ? filteredVulns.map((vuln) => (
                <tr key={vuln.id} className="group hover:bg-white/5 transition-colors">
                  <td className="px-8 py-6">
                    <div>
                      <p className="text-sm font-bold text-white mb-1">{vuln.name}</p>
                      <p className="text-[10px] text-slate-500 font-mono">CVE-2024-{vuln.id.slice(0, 4).toUpperCase()}</p>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-2 text-slate-400 hover:text-[#ff2770] transition-colors cursor-pointer">
                      <ExternalLink className="w-3 h-3" />
                      <span className="text-xs font-mono">{vuln.endpoint}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6">
                    <span className={cn(
                      "px-3 py-1 rounded-full text-[10px] font-bold uppercase tracking-widest border",
                      severityColors[vuln.severity]
                    )}>
                      {vuln.severity}
                    </span>
                  </td>
                  <td className="px-8 py-6">
                    <div className="flex items-center gap-3">
                      <div className="flex-1 h-1.5 w-24 bg-white/5 rounded-full overflow-hidden">
                        <div 
                          className={cn(
                            "h-full rounded-full",
                            vuln.cvssBase >= 9 ? 'bg-red-500' : vuln.cvssBase >= 7 ? 'bg-orange-500' : 'bg-[#ff2770]'
                          )}
                          style={{ width: `${vuln.cvssBase * 10}%` }}
                        ></div>
                      </div>
                      <span className="text-xs font-bold text-white">{vuln.cvssBase.toFixed(1)}</span>
                    </div>
                  </td>
                  <td className="px-8 py-6 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button 
                        onClick={() => setSelectedVuln(vuln)}
                        className="px-3 py-1.5 bg-white/5 border border-white/10 rounded-lg text-[10px] font-bold uppercase tracking-widest text-slate-400 hover:text-white hover:bg-white/10 transition-all"
                      >
                        Details
                      </button>
                      <button 
                        onClick={() => showToast(`Options for ${vuln.name}`)}
                        className="p-1.5 text-slate-500 hover:text-white transition-colors"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr>
                  <td colSpan={5} className="px-8 py-20 text-center">
                    <div className="flex flex-col items-center gap-4 text-slate-600">
                      <Shield className="w-12 h-12 opacity-20" />
                      <p className="text-sm">No vulnerabilities found matching your filters.</p>
                    </div>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      <AnimatePresence>
        {selectedVuln && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
            <motion.div 
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="w-full max-w-4xl bg-[#111114] border border-white/10 rounded-3xl overflow-hidden shadow-2xl flex flex-col max-h-[90vh]"
            >
              {/* Modal Header */}
              <div className="p-6 border-b border-white/5 flex items-center justify-between bg-white/5">
                <div className="flex items-center gap-4">
                  <div className={cn(
                    "w-12 h-12 rounded-2xl flex items-center justify-center border",
                    severityColors[selectedVuln.severity]
                  )}>
                    <ShieldAlert className="w-6 h-6" />
                  </div>
                  <div>
                    <h2 className="text-xl font-bold text-white">{selectedVuln.name}</h2>
                    <div className="flex items-center gap-3 mt-1">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-slate-500">Confidence:</span>
                      <span className={cn(
                        "text-[10px] font-bold uppercase tracking-widest",
                        selectedVuln.confidenceLevel === 'High' ? 'text-emerald-400' : selectedVuln.confidenceLevel === 'Medium' ? 'text-orange-400' : 'text-slate-400'
                      )}>
                        {selectedVuln.confidenceLevel || 'Medium'} ({selectedVuln.confidence}%)
                      </span>
                    </div>
                  </div>
                </div>
                <button 
                  onClick={() => setSelectedVuln(null)}
                  className="p-2 hover:bg-white/10 rounded-xl transition-all text-slate-500 hover:text-white"
                >
                  <X className="w-6 h-6" />
                </button>
              </div>

              {/* Modal Content */}
              <div className="flex-1 overflow-y-auto p-8 space-y-8 custom-scrollbar">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
                  <div className="md:col-span-2 space-y-8">
                    {/* Reasoning Section */}
                    <section className="space-y-3">
                      <div className="flex items-center gap-2 text-[#ff2770]">
                        <Bug className="w-4 h-4" />
                        <h3 className="text-xs font-bold uppercase tracking-widest">Analysis & Reasoning</h3>
                      </div>
                      <div className="p-6 bg-white/5 border border-white/5 rounded-2xl">
                        <p className="text-sm text-slate-300 leading-relaxed">
                          {selectedVuln.reasoning || selectedVuln.description}
                        </p>
                      </div>
                    </section>

                    {/* Proof of Concept */}
                    <section className="space-y-3">
                      <div className="flex items-center gap-2 text-orange-400">
                        <Terminal className="w-4 h-4" />
                        <h3 className="text-xs font-bold uppercase tracking-widest">Proof of Concept</h3>
                      </div>
                      <div className="p-6 bg-black/40 border border-white/5 rounded-2xl font-mono text-xs text-slate-400 whitespace-pre-wrap">
                        {selectedVuln.poc}
                      </div>
                    </section>

                    {/* Exploit Result */}
                    {selectedVuln.exploitResult && (
                      <section className="space-y-3">
                        <div className="flex items-center gap-2 text-red-500">
                          <Zap className="w-4 h-4" />
                          <h3 className="text-xs font-bold uppercase tracking-widest">Exploitation Evidence</h3>
                        </div>
                        <div className="p-6 bg-red-500/5 border border-red-500/20 rounded-2xl">
                          <div className="p-4 bg-black/40 rounded-xl font-mono text-xs text-red-400 whitespace-pre-wrap border border-red-500/10">
                            {selectedVuln.exploitResult}
                          </div>
                        </div>
                      </section>
                    )}

                    {/* Suggested Payload */}
                    <section className="space-y-3">
                      <div className="flex items-center gap-2 text-emerald-400">
                        <Target className="w-4 h-4" />
                        <h3 className="text-xs font-bold uppercase tracking-widest">Suggested Payload</h3>
                      </div>
                      <div className="p-4 bg-emerald-500/5 border border-emerald-500/10 rounded-xl font-mono text-xs text-emerald-400 break-all">
                        {selectedVuln.suggestedPayload || 'N/A'}
                      </div>
                    </section>

                    {/* Bonus Task / Advanced Insights */}
                    {selectedVuln.bonusTask && (
                      <section className="space-y-3">
                        <div className="flex items-center gap-2 text-purple-400">
                          <Lightbulb className="w-4 h-4" />
                          <h3 className="text-xs font-bold uppercase tracking-widest">Advanced Insights & Fuzzing</h3>
                        </div>
                        <div className="p-6 bg-purple-500/5 border border-purple-500/10 rounded-2xl text-sm text-purple-300 leading-relaxed">
                          {selectedVuln.bonusTask}
                        </div>
                      </section>
                    )}
                  </div>

                  <div className="space-y-8">
                    {/* Metadata */}
                    <div className="p-6 bg-white/5 border border-white/5 rounded-2xl space-y-4">
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Target Endpoint</p>
                        <p className="text-sm font-mono text-white break-all">{selectedVuln.endpoint}</p>
                      </div>
                      {selectedVuln.exactPayloadUrl && (
                        <div>
                          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Exact Payload URL</p>
                          <p className="text-sm font-mono text-red-400 break-all">{selectedVuln.exactPayloadUrl}</p>
                        </div>
                      )}
                      {selectedVuln.parameter && (
                        <div>
                          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Vulnerable Parameter</p>
                          <p className="text-sm font-mono text-red-400 break-all">{selectedVuln.parameter}</p>
                        </div>
                      )}
                      {selectedVuln.cveId && (
                        <div>
                          <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">CVE ID</p>
                          <p className="text-sm font-mono text-orange-400 break-all">{selectedVuln.cveId}</p>
                        </div>
                      )}
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">CVSS Score</p>
                        <p className="text-lg font-bold text-white">{selectedVuln.cvssBase.toFixed(1)}</p>
                      </div>
                      <div>
                        <p className="text-[10px] text-slate-500 uppercase tracking-widest font-bold mb-1">Detection Time</p>
                        <p className="text-xs text-slate-400">{new Date(selectedVuln.timestamp).toLocaleString()}</p>
                      </div>
                    </div>

                    {/* Tool Evidence */}
                    {selectedVuln.toolEvidence && (
                      <section className="space-y-3">
                        <div className="flex items-center gap-2 text-blue-400">
                          <Terminal className="w-4 h-4" />
                          <h3 className="text-xs font-bold uppercase tracking-widest">Tool Evidence</h3>
                        </div>
                        <div className="p-4 bg-blue-500/5 border border-blue-500/10 rounded-xl font-mono text-[10px] text-blue-300 whitespace-pre-wrap break-all">
                          {selectedVuln.toolEvidence}
                        </div>
                      </section>
                    )}

                    {/* Remediation */}
                    <section className="space-y-3">
                      <div className="flex items-center gap-2 text-emerald-400">
                        <Lightbulb className="w-4 h-4" />
                        <h3 className="text-xs font-bold uppercase tracking-widest">Remediation</h3>
                      </div>
                      <div className="p-6 bg-emerald-500/5 border border-emerald-500/10 rounded-2xl">
                        <p className="text-xs text-emerald-400 leading-relaxed">
                          {selectedVuln.remediation}
                        </p>
                      </div>
                    </section>
                  </div>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="p-6 border-t border-white/5 flex justify-end gap-4 bg-white/5">
                <button 
                  onClick={() => setSelectedVuln(null)}
                  className="px-6 py-2 bg-white/5 border border-white/10 rounded-xl text-sm font-bold text-slate-400 hover:text-white transition-all"
                >
                  Close
                </button>
                <button 
                  onClick={() => handleExploit(selectedVuln)}
                  disabled={isExploiting}
                  className={cn(
                    "px-6 py-2 rounded-xl text-sm font-bold transition-all flex items-center gap-2",
                    isExploiting 
                      ? "bg-slate-800 text-slate-500 cursor-not-allowed" 
                      : "bg-red-600 hover:bg-red-700 text-white shadow-lg shadow-red-900/20"
                  )}
                >
                  {isExploiting ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                      Exploiting...
                    </>
                  ) : (
                    <>
                      <Zap className="w-4 h-4" />
                      Exploit Now
                    </>
                  )}
                </button>
                <button 
                  onClick={handleGenerateTicket}
                  className="px-6 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-xl text-sm font-bold shadow-lg shadow-[#ff2770]/20"
                >
                  Generate Ticket
                </button>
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
