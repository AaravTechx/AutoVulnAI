import { Crawler, Endpoint } from './crawler';
import { Fuzzer } from './fuzzer';
import { scanSQLi } from './sqli';
import { GoogleGenAI } from "@google/genai";
import { ExternalToolBridge } from './external_tools';
import { AdvancedScanners } from './advanced_scanners';
import { exec } from 'child_process';
import { promisify } from 'util';
import _ from 'lodash';
import dotenv from 'dotenv';

const execAsync = promisify(exec);

dotenv.config();

export interface ValidationResult {
  name: string;
  severity: 'Critical' | 'High' | 'Medium' | 'Low';
  endpoint: string;
  parameter?: string;
  confidence: 'High' | 'Medium' | 'Low';
  evidence: any;
  reasoning: string;
  attackScenario: string;
  suggestedPayload?: string;
  manualVerification: string;
  description: string;
  remediation: string;
  poc?: string;
}

export class ValidationEngine {
  private targetUrl: string;
  private results: ValidationResult[] = [];
  private onProgress?: (data: any) => void;
  private ai: GoogleGenAI;
  private isStopped = false;
  private crawler: Crawler | null = null;
  private hasTools: Record<string, boolean> = {};

  constructor(targetUrl: string, onProgress?: (data: any) => void) {
    this.targetUrl = targetUrl;
    this.onProgress = onProgress;
    this.ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });
    this.checkExternalTools();
  }

  private async checkExternalTools() {
    const tools = ['nmap', 'nuclei', 'subfinder', 'sqlmap', 'ffuf', 'httpx', 'katana'];
    for (const tool of tools) {
      try {
        await execAsync(`which ${tool}`);
        this.hasTools[tool] = true;
        this.emit('log', { message: `[Bridge] External tool detected: ${tool}` });
      } catch {
        this.hasTools[tool] = false;
      }
    }
  }

  stop() {
    this.isStopped = true;
    if (this.crawler) this.crawler.stop();
    this.emit('log', { message: '[!] SCAN ABORTED: Client disconnected.' });
  }

  private emit(type: 'log' | 'finding' | 'progress', data: any) {
    if (this.onProgress) {
      this.onProgress({ type, ...data });
    }
  }

  async run(maxPages = 50) {
    const timeout = setTimeout(() => {
      this.emit('log', { message: '[!] SCAN TIMEOUT: Assessment exceeded 30-minute limit. Terminating...' });
      throw new Error('Scan timed out');
    }, 1800000); // 30 minutes

    let endpoints: Endpoint[] = [];
    let techStack: string[] = [];

    try {
      if (this.isStopped) return { targetUrl: this.targetUrl, techStack: [], results: [], timestamp: new Date().toISOString() };
      
      this.emit('log', { message: 'Initializing Enterprise DAST Engine v3.0.0 (Advanced Mode)...' });
      this.emit('progress', { progress: 5 });

      try {
        if (this.isStopped) throw new Error('Stopped');
        this.emit('log', { message: 'PHASE 1: Advanced Recon & Endpoint Discovery...' });
        
        // Use nmap if available
        if (this.hasTools['nmap']) {
          this.emit('log', { message: '[Bridge] Launching nmap for precise port discovery...' });
          const domain = new URL(this.targetUrl).hostname;
          const openPorts = await ExternalToolBridge.runNmap(domain);
          this.emit('log', { message: `[Bridge] nmap found ${openPorts.length} open ports: ${openPorts.join(', ')}` });
        }

        // Use subfinder if available
        if (this.hasTools['subfinder']) {
          this.emit('log', { message: '[Bridge] Launching subfinder for deep subdomain discovery...' });
          const domain = new URL(this.targetUrl).hostname;
          const subdomains = await ExternalToolBridge.runSubfinder(domain);
          this.emit('log', { message: `[Bridge] subfinder discovered ${subdomains.length} subdomains.` });
        }

        this.crawler = new Crawler(this.targetUrl, 3, maxPages, (msg) => {
          if (!this.isStopped) this.emit('log', { message: msg });
        });
        const crawlResult = await this.crawler.crawl();
        endpoints = crawlResult.endpoints;
        techStack = crawlResult.techStack;
        this.emit('log', { message: `Discovered ${endpoints.length} endpoints. Tech: ${techStack.join(', ')}` });
        
        this.emit('progress', { progress: 20 });
      } catch (reconError) {
        if (this.isStopped || reconError.message === 'Stopped') throw new Error('Stopped');
        this.emit('log', { message: `[!] Recon phase failed: ${reconError}. Attempting to proceed with discovered endpoints...` });
      }

      // 2. Smart Attack Phase
      if (this.isStopped) throw new Error('Stopped');
      this.emit('log', { message: 'PHASE 2: Smart Attack & Advanced Fuzzing...' });
      
      // Security Misconfiguration & Broken Access Control (Global checks)
      const misconfigFindings = await AdvancedScanners.detectSecurityMisconfig(this.targetUrl);
      for (const f of misconfigFindings) {
        this.results.push(f);
        this.emit('finding', { finding: f });
      }

      const accessControlFindings = await AdvancedScanners.detectBrokenAccessControl(this.targetUrl);
      for (const f of accessControlFindings) {
        this.results.push(f);
        this.emit('finding', { finding: f });
      }

      const smugglingFinding = await AdvancedScanners.detectHttpRequestSmuggling(this.targetUrl);
      if (smugglingFinding) {
        this.results.push(smugglingFinding);
        this.emit('finding', { finding: smugglingFinding });
      }

      const atoFinding = await AdvancedScanners.detectAccountTakeover({ url: this.targetUrl, method: 'POST', params: [], source: 'brute' });
      if (atoFinding) {
        this.results.push(atoFinding);
        this.emit('finding', { finding: atoFinding });
      }

      const rateLimitFinding = await AdvancedScanners.detectRateLimiting({ url: this.targetUrl, method: 'GET', params: [], source: 'brute' });
      if (rateLimitFinding) {
        this.results.push(rateLimitFinding);
        this.emit('finding', { finding: rateLimitFinding });
      }

      // Use nuclei if available
      if (this.hasTools['nuclei']) {
        this.emit('log', { message: '[Bridge] Launching nuclei for template-based vulnerability scanning...' });
        const nucleiFindings = await ExternalToolBridge.runNuclei(this.targetUrl);
        for (const finding of nucleiFindings) {
          const result: ValidationResult = {
            name: finding.info.name,
            severity: _.capitalize(finding.info.severity) as any,
            endpoint: finding.matched || finding.url,
            confidence: 'High',
            evidence: finding,
            reasoning: `Nuclei template ${finding['template-id']} matched.`,
            attackScenario: finding.info.description || 'Automated template match.',
            manualVerification: `Run: nuclei -t ${finding['template-id']} -u ${this.targetUrl}`,
            description: finding.info.description || 'Vulnerability detected by nuclei.',
            remediation: finding.info.remediation || 'Refer to nuclei documentation for this template.'
          };
          this.results.push(result);
          this.emit('finding', { finding: result });
        }
      }

      const tasks: (() => Promise<void>)[] = [];
      
      for (const endpoint of endpoints) {
        tasks.push(async () => {
          if (this.isStopped) return;
          this.emit('log', { message: `Testing ${endpoint.method} ${endpoint.url} (${endpoint.source})` });
          
          // Insecure Design Check (Headers & Cookies)
          const insecureDesignFinding = await AdvancedScanners.detectInsecureDesign(endpoint);
          if (insecureDesignFinding && !this.isStopped) {
            this.results.push(insecureDesignFinding);
            this.emit('finding', { finding: insecureDesignFinding });
          }

          // Account Takeover Check (Login/Reset)
          const atoCheck = await AdvancedScanners.detectAccountTakeover(endpoint);
          if (atoCheck && !this.isStopped) {
            this.results.push(atoCheck);
            this.emit('finding', { finding: atoCheck });
          }

          // Test each parameter
          for (const param of endpoint.params) {
            if (this.isStopped) return;
            
            // SSRF Check
            const ssrfFinding = await AdvancedScanners.detectSSRF(endpoint, param.name);
            if (ssrfFinding && !this.isStopped) {
              this.results.push(ssrfFinding);
              this.emit('finding', { finding: ssrfFinding });
            }

            // IDOR Check
            const idorFinding = await AdvancedScanners.detectIDOR(endpoint, param.name);
            if (idorFinding && !this.isStopped) {
              this.results.push(idorFinding);
              this.emit('finding', { finding: idorFinding });
            }

            // Business Logic Check
            const logicFinding = await AdvancedScanners.detectBusinessLogicFlaws(endpoint, param.name);
            if (logicFinding && !this.isStopped) {
              this.results.push(logicFinding);
              this.emit('finding', { finding: logicFinding });
            }

            // Open Redirect Check
            const redirectFinding = await AdvancedScanners.detectOpenRedirect(endpoint, param.name);
            if (redirectFinding && !this.isStopped) {
              this.results.push(redirectFinding);
              this.emit('finding', { finding: redirectFinding });
            }

            // XSS Check
            try {
              const xssFinding = await this.detectXSS(endpoint, param.name);
              if (xssFinding && !this.isStopped) {
                this.results.push(xssFinding);
                this.emit('finding', { finding: xssFinding });
              }
            } catch (e) {
              this.emit('log', { message: `[!] Error testing XSS on ${endpoint.url}: ${e}` });
            }

            // SQLi Check (Timing & Error based)
            try {
              if (this.isStopped) return;
              const sqliFinding = await AdvancedScanners.detectSQLi(endpoint, param.name);
              if (sqliFinding && !this.isStopped) {
                this.results.push(sqliFinding);
                this.emit('finding', { finding: sqliFinding });
              }
            } catch (e) {
              this.emit('log', { message: `[!] Error testing SQLi on ${endpoint.url}: ${e}` });
            }
          }

          // Header Injection Check
          try {
            if (this.isStopped) return;
            const headerFinding = await this.detectHeaderInjection(endpoint);
            if (headerFinding && !this.isStopped) {
              this.results.push(headerFinding);
              this.emit('finding', { finding: headerFinding });
            }
          } catch (e) {
            this.emit('log', { message: `[!] Error testing Header Injection on ${endpoint.url}: ${e}` });
          }
        });
      }

      await Fuzzer.runConcurrent(tasks, 3);
      if (this.isStopped) throw new Error('Stopped');
      this.emit('progress', { progress: 70 });

      // 3. AI Analysis & False Positive Reduction
      if (!this.isStopped && this.results.length > 0) {
        this.emit('log', { message: 'PHASE 3: AI Validation & Severity Scoring...' });
        await this.analyzeFindingsWithAI();
      }
      
      if (!this.isStopped) {
        this.emit('progress', { progress: 100 });
        this.emit('log', { message: `Scan complete. ${this.results.length} vulnerabilities validated.` });
      }

      clearTimeout(timeout);
      return {
        targetUrl: this.targetUrl,
        techStack,
        results: this.results,
        timestamp: new Date().toISOString()
      };
    } catch (error: any) {
      clearTimeout(timeout);
      if (error.message === 'Stopped' || this.isStopped) {
        return { targetUrl: this.targetUrl, techStack: [], results: [], timestamp: new Date().toISOString() };
      }
      throw error;
    }
  }

  private async detectXSS(endpoint: Endpoint, paramName: string): Promise<ValidationResult | null> {
    const payloads = [
      { p: "<script>alert(1)</script>", type: 'Basic' },
      { p: "\"'><script>alert(1)</script>", type: 'Breakout' },
      { p: "<img src=x onerror=alert(1)>", type: 'Event' },
      { p: "javascript:alert(1)", type: 'Protocol' },
      { p: "<svg onload=alert(1)>", type: 'SVG' },
      { p: "<details open ontoggle=alert(1)>", type: 'HTML5' },
      { p: "'-alert(1)-'", type: 'JS-Context' }
    ];

    const baseline = await Fuzzer.makeRequest(endpoint.url, endpoint.method, endpoint.params, {});
    if (!baseline) return null;

    for (const { p, type } of payloads) {
      const mutated = Fuzzer.mutatePayload(p);
      for (const payload of mutated) {
        const response = await Fuzzer.makeRequest(endpoint.url, endpoint.method, endpoint.params, { [paramName]: payload });
        if (!response) continue;

        const contentType = (response.headers['content-type'] || '').toLowerCase();
        if (!contentType.includes('text/html')) {
           continue; // XSS is mostly relevant in HTML context
        }

        const body = typeof response.data === 'string' ? response.data : JSON.stringify(response.data);
        const decodedPayload = decodeURIComponent(payload);

        // Check if the payload is reflected
        if (body.includes(decodedPayload) || body.includes(payload)) {
          // Context Analysis - Look for dangerous contexts
          let isDangerous = false;
          let context = 'Safe or Unknown Context';

          // 1. Inside a script tag
          if (body.includes(`<script>`) && body.includes(decodedPayload)) {
            context = 'Script Context';
            isDangerous = true;
          }
          // 2. Inside an event handler
          else if (body.includes(`on`) && body.includes(decodedPayload)) {
            context = 'Event Handler Context';
            isDangerous = true;
          }
          // 3. Inside an attribute
          else if (body.includes(`="`) && body.includes(decodedPayload)) {
            context = 'Attribute Context';
            // Check if it's a dangerous attribute
            if (body.includes('src="') || body.includes('href="')) {
              isDangerous = true;
            }
          }

          if (isDangerous) {
            return {
              name: `Reflected XSS (${type})`,
              severity: 'High',
              endpoint: endpoint.url,
              parameter: paramName,
              confidence: 'High',
              evidence: { payload, context, status: response.status },
              reasoning: `Input reflected in ${context} without sanitization in an HTML response.`,
              attackScenario: `Attacker injects script via ${paramName} parameter.`,
              suggestedPayload: payload,
              manualVerification: `Visit ${endpoint.url}?${paramName}=${payload}`,
              description: `Reflected XSS occurs when untrusted input is echoed back to the user in a dangerous context.`,
              remediation: `Use context-aware output encoding.`,
              poc: AdvancedScanners.generateCurlPoC(endpoint, paramName, payload)
            };
          }
        }
      }
    }
    return null;
  }

  private async detectHeaderInjection(endpoint: Endpoint): Promise<ValidationResult | null> {
    const headers = { 'X-Forwarded-For': '127.0.0.1', 'Referer': 'https://evil.com', 'X-Api-Version': '1.0%0d%0aSet-Cookie: vuln=true' };
    const response = await Fuzzer.makeRequest(endpoint.url, endpoint.method, endpoint.params, {}, headers);
    if (response) {
      const body = JSON.stringify(response.data);
      if (body.includes('evil.com')) {
        return {
          name: 'Header Reflection / Potential SSRF',
          severity: 'Medium',
          endpoint: endpoint.url,
          confidence: 'Medium',
          evidence: { header: 'Referer', value: 'evil.com' },
          reasoning: `Referer header value reflected in response body.`,
          attackScenario: `Attacker might use this to bypass IP filters or perform SSRF.`,
          manualVerification: `Modify Referer header and check for reflection.`,
          description: `Header injection can lead to various attacks including cache poisoning.`,
          remediation: `Sanitize all header inputs.`,
          poc: `curl -H "Referer: evil.com" ${endpoint.url}`
        };
      }
      
      const responseHeaders = JSON.stringify(response.headers).toLowerCase();
      if (responseHeaders.includes('vuln=true')) {
        return {
          name: 'HTTP Response Splitting',
          severity: 'High',
          endpoint: endpoint.url,
          confidence: 'High',
          evidence: { header: 'X-Api-Version', injected: 'Set-Cookie: vuln=true' },
          reasoning: `Server allowed CR/LF injection in headers, leading to response splitting.`,
          attackScenario: `Attacker can inject arbitrary headers or split the response to perform XSS or cache poisoning.`,
          manualVerification: `Inject CR/LF in a header and check if new headers appear in response.`,
          description: `HTTP response splitting occurs when an application fails to sanitize input used in response headers.`,
          remediation: `Strip CR/LF characters from all header inputs.`,
          poc: `curl -v -H "X-Api-Version: 1.0\\r\\nSet-Cookie: vuln=true" ${endpoint.url}`
        };
      }
    }
    return null;
  }

  private async analyzeFindingsWithAI() {
    try {
      const prompt = `You are an expert security analyst reviewing DAST scan results for ${this.targetUrl}.
      Your task is to filter out false positives and refine the true positives.
      
      Instructions:
      1. Review each finding carefully.
      2. If a finding is clearly a false positive (e.g., a 404 page returning 200 OK, a generic error message not leaking data, or a reflected payload that is not executable in a dangerous context), REMOVE IT from the final array.
      3. For XSS specifically, only keep findings where the payload is reflected in a dangerous context (e.g., inside a <script> tag, an event handler like onerror/onload, or a dangerous attribute like src/href). If it's reflected inside a <div> or <span> without dangerous attributes, it's likely safe.
      4. For true positives, ensure the severity (Critical, High, Medium, Low) is accurate based on real-world impact.
      5. Improve the reasoning, attackScenario, and remediation fields to be more specific and actionable.
      
      Input Findings: ${JSON.stringify(this.results)}
      
      Return ONLY a JSON array of objects matching the ValidationResult interface containing ONLY the true positive findings.`;

      const response = await this.ai.models.generateContent({
        model: "gemini-3.1-flash-preview",
        contents: prompt,
        config: { responseMimeType: "application/json" }
      });

      const aiResults = JSON.parse(response.text);
      if (Array.isArray(aiResults)) {
        this.results = aiResults;
      }
    } catch (e) {
      console.error('[AI] Analysis failed:', e);
    }
  }
}
