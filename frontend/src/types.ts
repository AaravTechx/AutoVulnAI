export interface UserProfile {
  uid: string;
  email: string;
  displayName?: string;
  role: 'admin' | 'analyst' | 'developer';
  createdAt: string;
}

export interface Scan {
  id: string;
  targetUrl: string;
  scanType: 'Full Internal' | 'Quick Scan' | 'Compliance' | 'Database Scan' | 'Full External';
  status: 'Running' | 'Completed' | 'Failed' | 'Pending';
  timestamp: string;
  logs: string[];
  severityHits: {
    critical: number;
    high: number;
    medium: number;
    low: number;
  };
  results?: any[];
  techStack?: string[];
  userId: string;
}

export interface Vulnerability {
  id: string;
  scanId: string;
  name: string;
  endpoint: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  cvssBase: number;
  description: string;
  poc: string;
  remediation: string;
  confidence: number;
  confidenceLevel?: 'High' | 'Medium' | 'Low';
  reasoning?: string;
  suggestedPayload?: string;
  parameter?: string;
  bonusTask?: string;
  cveId?: string;
  exactPayloadUrl?: string;
  toolEvidence?: string;
  userId: string;
  timestamp: string;
  exploitResult?: string;
  exploitStatus?: string;
}
