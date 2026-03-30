import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { 
  FileText, Download, Share2, Calendar, 
  Search, Filter, Plus, MoreVertical,
  CheckCircle2, Clock, AlertCircle, Shield, Bell,
  FileJson, FileSpreadsheet, File as FileIcon, X
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { dataApi } from '../api';

type ActionType = 'Export' | 'Share' | 'Generate' | 'Schedule';

export default function Reports() {
  const navigate = useNavigate();
  const [reports, setReports] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('All');
  const [timeRange, setTimeRange] = useState('Last 6 Months');
  const [searchQuery, setSearchQuery] = useState('');
  const [showFilterMenu, setShowFilterMenu] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [activeAction, setActiveAction] = useState<{type: ActionType, reportId?: string} | null>(null);
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    const fetchReports = async () => {
      try {
        const scans = await dataApi.getScans();
        const vulns = await dataApi.getVulnerabilities();
        
        const mappedReports = scans.map(scan => {
          const scanVulns = vulns.filter(v => v.scanId === scan.id);
          const critical = scanVulns.filter(v => v.severity === 'Critical').length;
          const high = scanVulns.filter(v => v.severity === 'High').length;
          const medium = scanVulns.filter(v => v.severity === 'Medium').length;
          const low = scanVulns.filter(v => v.severity === 'Low').length;
          
          let riskLevel = 'Low';
          if (critical > 0) riskLevel = 'Critical';
          else if (high > 0) riskLevel = 'High';
          else if (medium > 0) riskLevel = 'Medium';
          
          return {
            id: scan.id,
            title: `${scan.scanType} - ${scan.targetUrl}`,
            date: new Date(scan.timestamp).toLocaleDateString(),
            status: scan.status,
            score: Math.max(0, 100 - (critical * 10) - (high * 5) - (medium * 2)),
            critical,
            high,
            medium,
            low,
            type: scan.scanType,
            target: scan.targetUrl,
            riskLevel,
            scanInfo: {
              start: new Date(scan.timestamp).toLocaleString(),
              finish: scan.status === 'Completed' ? new Date(scan.timestamp).toLocaleString() : 'Running',
              duration: 'N/A',
              tests: scan.logs?.length || 0
            },
            findings: scanVulns.filter(v => ['Critical', 'High', 'Medium'].includes(v.severity)).map(v => ({
              id: v.id,
              title: v.name,
              cvss: v.cvssBase,
              epss: 0,
              summary: v.description,
              recommendation: v.remediation,
              severity: v.severity,
              endpoint: v.endpoint
            }))
          };
        });
        
        setReports(mappedReports.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()));
      } catch (err) {
        console.error("Failed to fetch reports data:", err);
      } finally {
        setLoading(false);
      }
    };
    
    fetchReports();
  }, []);

  const showToast = (message: string) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  const handleAction = (action: ActionType, reportId?: string) => {
    setActiveAction({type: action, reportId});
  };

  const closeAction = () => {
    setActiveAction(null);
  };

  const downloadFile = (content: string, fileName: string, contentType: string) => {
    const a = document.createElement('a');
    const file = new Blob([content], { type: contentType });
    a.href = URL.createObjectURL(file);
    a.download = fileName;
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const exportAsPDF = (data: any[], title: string) => {
    try {
      const doc = new jsPDF();
      const primaryColor = [255, 39, 112]; // #ff2770
      const secondaryColor = [17, 17, 20]; // Dark background
      
      data.forEach((report, index) => {
        if (index > 0) doc.addPage();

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
        doc.text(report.title, 14, 55);
        
        doc.setFontSize(12);
        doc.setTextColor(100, 100, 100);
        doc.text(`Target: ${report.target || 'N/A'}`, 14, 65);
        
        // --- Summary Section ---
        doc.setDrawColor(230, 230, 230);
        doc.line(14, 75, 196, 75);
        
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.text('Summary', 14, 85);
        
        // Risk Level Badge
        const riskColor = report.riskLevel === 'Critical' ? [220, 38, 38] : 
                          report.riskLevel === 'High' ? [255, 39, 112] : 
                          report.riskLevel === 'Medium' ? [249, 115, 22] : [16, 185, 129];
        
        doc.setFillColor(riskColor[0], riskColor[1], riskColor[2]);
        doc.roundedRect(14, 90, 40, 10, 2, 2, 'F');
        doc.setTextColor(255, 255, 255);
        doc.setFontSize(10);
        doc.text(`Risk: ${report.riskLevel || 'Unknown'}`, 18, 96.5);
        
        // Risk Ratings Chart (Simplified)
        doc.setTextColor(100, 100, 100);
        doc.text('Risk Ratings:', 70, 90);
        
        const ratings = [
          { label: 'Critical', count: report.critical, color: [220, 38, 38] },
          { label: 'High', count: report.high, color: [255, 39, 112] },
          { label: 'Medium', count: report.medium || 0, color: [249, 115, 22] },
          { label: 'Low', count: report.low || 0, color: [16, 185, 129] }
        ];
        
        ratings.forEach((r, i) => {
          doc.setFillColor(240, 240, 240);
          doc.rect(70, 95 + (i * 6), 100, 4, 'F');
          
          const total = Math.max(report.critical + report.high + (report.medium || 0) + (report.low || 0), 1);
          const width = Math.min(100, (r.count / total) * 100);
          if (width > 0) {
            doc.setFillColor(r.color[0], r.color[1], r.color[2]);
            doc.rect(70, 95 + (i * 6), width, 4, 'F');
          }
          
          doc.setFontSize(8);
          doc.setTextColor(100, 100, 100);
          doc.text(`${r.label}: ${r.count}`, 172, 98.5 + (i * 6));
        });
        
        // Scan Info
        doc.setFontSize(10);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'bold');
        doc.text('Scan Information:', 14, 130);
        doc.setFont('helvetica', 'normal');
        doc.setTextColor(100, 100, 100);
        doc.text(`Start: ${report.scanInfo?.start || 'N/A'}`, 14, 137);
        doc.text(`Finish: ${report.scanInfo?.finish || 'N/A'}`, 14, 143);
        doc.text(`Duration: ${report.scanInfo?.duration || 'N/A'}`, 14, 149);
        doc.text(`Tests: ${report.scanInfo?.tests || 0}`, 14, 155);
        
        // --- Findings Section ---
        doc.setFontSize(14);
        doc.setTextColor(0, 0, 0);
        doc.setFont('helvetica', 'bold');
        doc.text('Detailed Findings', 14, 175);
        
        if (report.findings && report.findings.length > 0) {
          let currentY = 185;
          report.findings.forEach((finding: any, fIndex: number) => {
            if (currentY > 250) {
              doc.addPage();
              currentY = 20;
            }
            
            doc.setFontSize(11);
            doc.setTextColor(primaryColor[0], primaryColor[1], primaryColor[2]);
            doc.text(`${fIndex + 1}. ${finding.title}`, 14, currentY);
            
            autoTable(doc, {
              startY: currentY + 5,
              head: [['ID', 'CVSS', 'EPSS', 'Exploit']],
              body: [[finding.id, finding.cvss, finding.epss, 'N/A']],
              theme: 'striped',
              headStyles: { fillColor: [200, 200, 200], textColor: [0, 0, 0] },
              margin: { left: 14, right: 14 },
            });
            
            doc.setFontSize(9);
            doc.setTextColor(100, 100, 100);
            doc.setFont('helvetica', 'normal');
            const summaryLines = doc.splitTextToSize(`Summary: ${finding.summary}`, 180);
            doc.text(summaryLines, 14, (doc as any).lastAutoTable.finalY + 10);
            
            currentY = (doc as any).lastAutoTable.finalY + 10 + (summaryLines.length * 4);

            doc.setTextColor(0, 0, 0);
            doc.setFont('helvetica', 'bold');
            doc.text('Recommendation:', 14, currentY + 5);
            doc.setFont('helvetica', 'normal');
            doc.setTextColor(100, 100, 100);
            const recLines = doc.splitTextToSize(finding.recommendation, 180);
            doc.text(recLines, 14, currentY + 10);
            
            currentY = currentY + 10 + (recLines.length * 4) + 15;
          });
        } else {
          doc.setFontSize(10);
          doc.setTextColor(150, 150, 150);
          doc.text('No critical vulnerabilities found in this assessment.', 14, 185);
        }
      });
      
      // --- Footer ---
      const pageCount = (doc as any).internal.getNumberOfPages();
      for (let i = 1; i <= pageCount; i++) {
        doc.setPage(i);
        doc.setFontSize(8);
        doc.setTextColor(150, 150, 150);
        doc.text(`Page ${i} of ${pageCount}`, 105, 285, { align: 'center' });
        doc.text('Confidential - AutoVuln-AI Security', 14, 285);
      }

      doc.save(`${title.toLowerCase().replace(/\s+/g, '_')}.pdf`);
    } catch (error) {
      console.error('PDF Generation Error:', error);
      throw error;
    }
  };

  const exportAsCSV = (data: any[], title: string) => {
    const headers = ['Title', 'Date', 'Type', 'Status', 'Score', 'Critical', 'High', 'Medium', 'Low'];
    const csvRows = [
      headers.join(','),
      ...data.map(r => [
        `"${r.title}"`,
        r.date,
        r.type,
        r.status,
        r.score,
        r.critical,
        r.high,
        r.medium || 0,
        r.low || 0
      ].join(','))
    ];
    downloadFile(csvRows.join('\n'), `${title.toLowerCase().replace(/\s+/g, '_')}.csv`, 'text/csv');
  };

  const exportAsJSON = (data: any[], title: string) => {
    downloadFile(JSON.stringify(data, null, 2), `${title.toLowerCase().replace(/\s+/g, '_')}.json`, 'application/json');
  };

  const handleExport = async (format: 'PDF' | 'CSV' | 'JSON') => {
    setIsGenerating(true);
    // Minimal delay for UX feedback
    await new Promise(resolve => setTimeout(resolve, 600));
    
    try {
      if (activeAction?.type === 'Generate') {
        const data = activeTab === 'All' ? reports : reports.filter(r => r.type === activeTab);
        const title = `Security Summary Report - ${activeTab}`;
        if (format === 'PDF') exportAsPDF(data, title);
        else if (format === 'CSV') exportAsCSV(data, title);
        else exportAsJSON(data, title);
        showToast(`Full ${format} report generated successfully`);
      } else if (activeAction?.reportId) {
        const report = reports.find(r => r.id === activeAction.reportId);
        if (report) {
          const title = report.title;
          if (format === 'PDF') exportAsPDF([report], title);
          else if (format === 'CSV') exportAsCSV([report], title);
          else exportAsJSON([report], title);
          showToast(`Report exported as ${format}`);
        }
      }
      closeAction();
    } catch (error: any) {
      console.error('Export error:', error);
      showToast(`Error: ${error.message || 'Failed to generate report'}`);
    } finally {
      setIsGenerating(false);
    }
  };

  const filteredReports = reports.filter(r => {
    const matchesTab = activeTab === 'All' || r.type.toLowerCase() === activeTab.toLowerCase();
    const matchesSearch = r.title.toLowerCase().includes(searchQuery.toLowerCase()) || 
                         r.type.toLowerCase().includes(searchQuery.toLowerCase());
    return matchesTab && matchesSearch;
  });

  return (
    <div className="max-w-7xl mx-auto space-y-8 relative">
      <AnimatePresence>
        {activeAction && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-50 p-4"
          >
            <motion.div 
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="bg-[#111114] border border-white/10 rounded-3xl p-8 w-full max-w-md relative overflow-hidden"
            >
              {/* Decorative background glow */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#ff2770]/10 blur-3xl -mr-16 -mt-16 rounded-full"></div>
              
              <div className="flex items-center justify-between mb-6">
                <h3 className="text-xl font-bold text-white">
                  {activeAction.type === 'Generate' ? 'Generate New Report' : 
                   activeAction.type === 'Export' ? 'Export Report' : 
                   activeAction.type === 'Share' ? 'Share Report' : 'Schedule Scan'}
                </h3>
                <button onClick={closeAction} className="p-2 hover:bg-white/5 rounded-full transition-colors">
                  <X className="w-5 h-5 text-slate-500" />
                </button>
              </div>

              {isGenerating ? (
                <div className="py-12 flex flex-col items-center justify-center space-y-4">
                  <div className="w-12 h-12 border-4 border-[#ff2770]/20 border-t-[#ff2770] rounded-full animate-spin"></div>
                  <p className="text-sm text-slate-400 animate-pulse">Processing your request...</p>
                </div>
              ) : (
                <>
                  {(activeAction.type === 'Export' || activeAction.type === 'Generate') ? (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-400 mb-4">
                        {activeAction.type === 'Generate' 
                          ? `Generate a comprehensive security report for ${activeTab} assessments.` 
                          : 'Select your preferred file format to download this report.'}
                      </p>
                      
                      <div className="grid grid-cols-1 gap-3">
                        <button 
                          onClick={() => handleExport('PDF')}
                          className="flex items-center gap-4 w-full p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 hover:border-[#ff2770]/30 transition-all group"
                        >
                          <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center text-red-500 group-hover:scale-110 transition-transform">
                            <FileIcon className="w-5 h-5" />
                          </div>
                          <div className="text-left">
                            <p className="text-sm font-bold text-white">Portable Document Format (PDF)</p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-widest">Best for printing & sharing</p>
                          </div>
                        </button>

                        <button 
                          onClick={() => handleExport('CSV')}
                          className="flex items-center gap-4 w-full p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 hover:border-[#ff2770]/30 transition-all group"
                        >
                          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 flex items-center justify-center text-emerald-500 group-hover:scale-110 transition-transform">
                            <FileSpreadsheet className="w-5 h-5" />
                          </div>
                          <div className="text-left">
                            <p className="text-sm font-bold text-white">Comma Separated Values (CSV)</p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-widest">Best for Excel & Data Analysis</p>
                          </div>
                        </button>

                        <button 
                          onClick={() => handleExport('JSON')}
                          className="flex items-center gap-4 w-full p-4 bg-white/5 border border-white/5 rounded-2xl hover:bg-white/10 hover:border-[#ff2770]/30 transition-all group"
                        >
                          <div className="w-10 h-10 rounded-xl bg-blue-500/10 flex items-center justify-center text-blue-500 group-hover:scale-110 transition-transform">
                            <FileJson className="w-5 h-5" />
                          </div>
                          <div className="text-left">
                            <p className="text-sm font-bold text-white">JSON Data Format</p>
                            <p className="text-[10px] text-slate-500 uppercase tracking-widest">Best for API integration</p>
                          </div>
                        </button>
                      </div>
                    </div>
                  ) : activeAction.type === 'Share' ? (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-400">Enter email addresses to share this report.</p>
                      <input 
                        type="email" 
                        placeholder="security-team@company.com"
                        className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm text-white focus:outline-none focus:border-[#ff2770]/50"
                      />
                      <button 
                        onClick={() => { showToast('Report shared successfully'); closeAction(); }}
                        className="w-full py-3 bg-[#ff2770] text-white rounded-xl text-sm font-bold hover:bg-[#ff2770]/80 transition-all"
                      >
                        Send Report
                      </button>
                    </div>
                  ) : (
                    <div className="space-y-4">
                      <p className="text-sm text-slate-400">Schedule a recurring security assessment.</p>
                      <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Frequency</label>
                          <select className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none">
                            <option>Weekly</option>
                            <option>Monthly</option>
                            <option>Quarterly</option>
                          </select>
                        </div>
                        <div className="space-y-1">
                          <label className="text-[10px] font-bold text-slate-500 uppercase">Day</label>
                          <select className="w-full bg-white/5 border border-white/10 rounded-lg p-2 text-xs text-white focus:outline-none">
                            <option>Monday</option>
                            <option>Friday</option>
                            <option>Sunday</option>
                          </select>
                        </div>
                      </div>
                      <button 
                        onClick={() => { showToast('Scan scheduled successfully'); closeAction(); }}
                        className="w-full py-3 bg-[#ff2770] text-white rounded-xl text-sm font-bold hover:bg-[#ff2770]/80 transition-all"
                      >
                        Confirm Schedule
                      </button>
                    </div>
                  )}
                </>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Toast Notification */}
      <AnimatePresence>
        {toast && (
          <motion.div 
            initial={{ opacity: 0, y: 20, x: 20 }}
            animate={{ opacity: 1, y: 0, x: 0 }}
            exit={{ opacity: 0, scale: 0.95 }}
            className="fixed bottom-8 right-8 z-[60] bg-[#111114] border border-[#ff2770]/50 text-white px-6 py-4 rounded-2xl shadow-2xl flex items-center gap-4"
          >
            <div className="w-8 h-8 rounded-full bg-[#ff2770]/10 flex items-center justify-center">
              <Bell className="w-4 h-4 text-[#ff2770]" />
            </div>
            <p className="text-sm font-medium">{toast}</p>
          </motion.div>
        )}
      </AnimatePresence>

      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white tracking-tight">Security Reports</h1>
          <p className="text-sm text-slate-500 mt-1">Review historical security assessments and compliance audits.</p>
        </div>
        <div className="flex gap-4">
          <button 
            onClick={() => handleAction('Schedule')}
            className="px-4 py-2 bg-white/5 border border-white/10 rounded-lg text-sm font-medium hover:bg-white/10 transition-all flex items-center gap-2"
          >
            <Calendar className="w-4 h-4" /> Schedule Scan
          </button>
          <button 
            onClick={() => handleAction('Generate')}
            className="px-4 py-2 bg-[#ff2770] hover:bg-[#ff2770]/80 text-white rounded-lg text-sm font-medium transition-all flex items-center gap-2 shadow-lg shadow-[#ff2770]/20"
          >
            <Plus className="w-4 h-4" /> Generate Report
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Analytics Card */}
        <div className="lg:col-span-2 bg-[#111114] border border-white/5 p-8 rounded-3xl">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h3 className="text-lg font-bold text-white">Reporting Analytics</h3>
              <p className="text-sm text-slate-500">Security audit and finding trends over time</p>
            </div>
            <select 
              value={timeRange}
              onChange={(e) => setTimeRange(e.target.value)}
              className="bg-white/5 border border-white/10 rounded-lg px-3 py-1.5 text-xs text-slate-400 focus:outline-none cursor-pointer hover:border-[#ff2770]/50 transition-colors"
            >
              <option value="Last 30 Days">Last 30 Days</option>
              <option value="Last 90 Days">Last 90 Days</option>
              <option value="Last 6 Months">Last 6 Months</option>
              <option value="Last Year">Last Year</option>
              <option value="All Time">All Time</option>
            </select>
          </div>
          <div className="h-[200px] flex items-end gap-2">
            {[40, 60, 45, 70, 55, 80, 65, 90, 75, 85, 70, 95].map((h, i) => (
              <div key={i} className="flex-1 bg-[#ff2770]/20 rounded-t-sm relative group">
                <div 
                  className="absolute bottom-0 left-0 w-full bg-[#ff2770] rounded-t-sm transition-all duration-500"
                  style={{ height: `${h}%` }}
                ></div>
                <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-[#111114] border border-white/10 px-2 py-1 rounded text-[10px] text-white opacity-0 group-hover:opacity-100 transition-opacity">
                  {h}%
                </div>
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-4 text-[10px] text-slate-500 uppercase tracking-widest font-bold">
            <span>Jan</span>
            <span>Feb</span>
            <span>Mar</span>
            <span>Apr</span>
            <span>May</span>
            <span>Jun</span>
          </div>
        </div>

        {/* Compliance Card */}
        <div className="bg-[#111114] border border-white/5 p-8 rounded-3xl flex flex-col">
          <div className="flex items-center justify-between mb-8">
            <h3 className="text-sm font-bold uppercase tracking-widest text-slate-500">Compliance Readiness</h3>
            <div className="flex items-center gap-1 text-emerald-400 text-xs font-bold">
              <Plus className="w-3 h-3" /> 4.2%
            </div>
          </div>
          <div className="text-center mb-8">
            <h2 className="text-5xl font-bold text-white mb-2">92%</h2>
            <p className="text-sm text-slate-500">Overall across all frameworks</p>
          </div>
          <div className="grid grid-cols-3 gap-4 mb-8">
            <div className="text-center">
              <p className="text-[10px] font-bold text-white mb-1">SOC2</p>
              <p className="text-[10px] text-emerald-400">Ready</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-bold text-white mb-1">HIPAA</p>
              <p className="text-[10px] text-orange-400">84%</p>
            </div>
            <div className="text-center">
              <p className="text-[10px] font-bold text-white mb-1">PCI</p>
              <p className="text-[10px] text-emerald-400">Ready</p>
            </div>
          </div>
          <div className="space-y-4 pt-8 border-t border-white/5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <FileText className="w-4 h-4 text-slate-500" />
                <span className="text-xs text-slate-300">Weekly PDF Summary</span>
              </div>
              <span className="text-[10px] font-bold text-emerald-400 uppercase">Active</span>
            </div>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Share2 className="w-4 h-4 text-slate-500" />
                <span className="text-xs text-slate-300">Slack Integration</span>
              </div>
              <span className="text-[10px] font-bold text-slate-500 uppercase">Disconnected</span>
            </div>
          </div>
        </div>
      </div>

      {/* Tabs and Search */}
      <div className="flex flex-wrap items-center justify-between gap-6">
        <div className="flex bg-white/5 p-1 rounded-xl border border-white/10">
          {['All', 'PCI-DSS', 'HIPAA', 'SOC2', 'Internal'].map(tab => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                "px-4 py-2 rounded-lg text-xs font-bold uppercase tracking-wider transition-all",
                activeTab === tab ? "bg-[#ff2770] text-white shadow-lg shadow-[#ff2770]/20" : "text-slate-500 hover:text-slate-300"
              )}
            >
              {tab}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-4 flex-1 max-w-md">
          <div className="relative w-full">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-500" />
            <input 
              type="text" 
              placeholder="Search reports..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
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
                  <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest p-2">Sort By</p>
                  <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Newest First</button>
                  <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Oldest First</button>
                  <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Highest Score</button>
                  <button className="w-full text-left px-3 py-2 text-xs text-slate-300 hover:bg-white/5 rounded-lg">Lowest Score</button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      {/* Reports Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filteredReports.length > 0 ? filteredReports.map((report) => (
          <motion.div 
            key={report.id}
            whileHover={{ y: -5 }}
            className="bg-[#111114] border border-white/5 p-6 rounded-3xl group cursor-pointer hover:border-[#ff2770]/30 transition-all"
          >
            <div className="flex items-start justify-between mb-6">
              <div className="w-12 h-12 rounded-2xl bg-white/5 flex items-center justify-center text-slate-400 group-hover:text-[#ff2770] transition-colors">
                {report.type === 'Internal' ? <Shield className="w-6 h-6" /> : <Shield className="w-6 h-6" />}
              </div>
              <button className="p-2 text-slate-600 hover:text-white transition-colors">
                <MoreVertical className="w-4 h-4" />
              </button>
            </div>
            
            <h3 className="text-lg font-bold text-white mb-1">{report.title}</h3>
            <p className="text-xs text-slate-500 mb-6">{report.date}</p>

            <div className="flex items-center gap-4 mb-6">
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-red-500"></div>
                <span className="text-xs font-bold text-white">{report.critical} Critical</span>
              </div>
              <div className="flex items-center gap-1.5">
                <div className="w-2 h-2 rounded-full bg-orange-500"></div>
                <span className="text-xs font-bold text-white">{report.high} High</span>
              </div>
              <div className="ml-auto flex items-center gap-2">
                <CheckCircle2 className="w-3 h-3 text-emerald-500" />
                <span className="text-[10px] font-bold text-emerald-500 uppercase tracking-widest">{report.status}</span>
              </div>
            </div>

            <div className="space-y-2 mb-8">
              <div className="flex justify-between text-[10px] font-bold uppercase tracking-widest text-slate-500">
                <span>Security Score</span>
                <span className="text-white">{report.score}%</span>
              </div>
              <div className="w-full h-1.5 bg-white/5 rounded-full overflow-hidden">
                <div 
                  className={cn(
                    "h-full rounded-full transition-all duration-1000",
                    report.score >= 80 ? 'bg-emerald-500' : report.score >= 60 ? 'bg-[#ff2770]' : 'bg-red-500'
                  )}
                  style={{ width: `${report.score}%` }}
                ></div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 pt-6 border-t border-white/5">
            <button 
              onClick={() => handleAction('Export', report.id)}
              className="flex items-center justify-center gap-2 py-2.5 bg-white/5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-white/10 transition-all"
            >
              <Download className="w-4 h-4" /> Export
            </button>
            <button 
              onClick={() => handleAction('Share', report.id)}
              className="flex items-center justify-center gap-2 py-2.5 bg-white/5 rounded-xl text-xs font-bold text-slate-400 hover:text-white hover:bg-white/10 transition-all"
            >
              <Share2 className="w-4 h-4" /> Share
            </button>
            </div>
          </motion.div>
        )) : (
          <div className="col-span-full py-20 text-center">
            <div className="w-16 h-16 bg-white/5 rounded-3xl flex items-center justify-center mx-auto mb-4">
              <Search className="w-8 h-8 text-slate-600" />
            </div>
            <h3 className="text-lg font-bold text-white">No reports found</h3>
            <p className="text-sm text-slate-500">Try adjusting your search or filters</p>
          </div>
        )}
      </div>
    </div>
  );
}

function cn(...inputs: any[]) {
  return inputs.filter(Boolean).join(' ');
}

function ShieldCheck({ className }: { className?: string }) {
  return <Shield className={className} />;
}
