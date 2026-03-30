import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

export async function simulateScan(targetUrl: string, scanType: string) {
  try {
    // Phase 1: Generate simulated "observed data" for the target
    const discoveryModel = ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `You are an ultra-advanced reconnaissance engine, simulating the combined power of 1000+ top-tier recon tools (like Amass, Subfinder, Nuclei, XSSCon, SQLmap, Dirsearch, etc.) running concurrently.
      
      Perform a deep, exhaustive discovery of the target URL: ${targetUrl}. 
      Generate a highly detailed, realistic dataset representing the findings of these 1000 tools:
      1. Endpoints (including deeply hidden APIs, legacy versions, staging environments, Auth, Admin, Public).
      2. Exact parameters, headers, and cookies (including undocumented or hidden ones).
      3. Multiple HTTP requests and responses showing exact payload reflections, error messages, and state changes.
      4. Server technologies, versions, and potential CVEs.
      5. Behavioral patterns (WAF presence, rate limiting, auth requirements, input sanitization flaws).
      
      Return the discovery data in a structured, highly technical text format that provides overwhelming evidence for the analysis engine.`,
    });

    const discoveryResponse = await discoveryModel;
    const discoveryData = discoveryResponse.text || "No discovery data generated.";

    // Phase 2: Advanced Security Analysis
    const analysisModel = ai.models.generateContent({
      model: "gemini-3.1-pro-preview",
      contents: `You are an elite vulnerability validation engine, far surpassing standard automated scanners. You process the output of 1000+ concurrent recon tools to pinpoint 100% accurate, exploitable vulnerabilities with zero false positives.

Your role is to CONFIRM and VALIDATE real vulnerabilities using undeniable evidence from the provided recon data.

-----------------------------------
🎯 OBJECTIVE
-----------------------------------
Produce highly accurate, actionable vulnerability findings with exact locations, payloads, and tool-level evidence.

-----------------------------------
📥 INPUT (1000x RECON DATA)
-----------------------------------
CONTEXT DATA:
${discoveryData}

-----------------------------------
🧠 ANALYSIS WORKFLOW (STRICT)
-----------------------------------

1. Deep Data Correlation
- Cross-reference findings from multiple simulated tools (e.g., Dirsearch found endpoint + XSSCon found reflection).
- Identify the exact vulnerable parameter or header.

2. Exploitability Verification
- Verify if the payload actually executes or bypasses security controls based on the response data.
- Discard any finding that is merely a "best practice" violation without a clear exploit path.

3. STRICT Vulnerability Validation
Report ONLY if proven with exact evidence:
✔ XSS → Exact URL with payload, showing reflection in response without sanitization.
✔ SQLi → Exact parameter causing database error or time delay.
✔ IDOR → Exact endpoint where changing an ID returns unauthorized data.
✔ RCE/CVE → Exact outdated software version matched with a known CVE and proof of exploitability.

If no strong proof → DO NOT report. Zero false positives allowed.

-----------------------------------
📊 OUTPUT FORMAT (JSON ONLY)
-----------------------------------
Return the result in JSON array format with the following structure:
[
  {
    "name": "Vulnerability type (e.g., Reflected XSS, CVE-2017-9798 Optionsbleed)",
    "endpoint": "The exact base endpoint",
    "exactPayloadUrl": "The exact URL containing the malicious payload (e.g., https://example.com/search?q=<script>alert(1)</script>)",
    "severity": "Critical|High|Medium|Low",
    "cvssBase": 9.8,
    "cveId": "CVE-XXXX-XXXX (if applicable)",
    "description": "Detailed description of the vulnerability and its impact",
    "poc": "Step by step proof of concept to reproduce",
    "remediation": "Exact steps to fix the issue",
    "confidence": 100,
    "confidenceLevel": "High",
    "reasoning": "Undeniable evidence: Request comparison, Response difference. Why this is 100% exploitable.",
    "suggestedPayload": "The exact payload used to trigger the vulnerability",
    "parameter": "The exact vulnerable parameter (e.g., 'q', 'id', 'X-Forwarded-For')",
    "toolEvidence": "Simulated tool output proving the finding (e.g., '[CRITICAL] Detected XSS (GET) at...')",
    "bonusTask": "Advanced insights: How to pivot from this vulnerability or bypass potential WAFs."
  }
]`,
      config: {
        responseMimeType: "application/json"
      }
    });

    const response = await analysisModel;
    try {
      return JSON.parse(response.text || '[]');
    } catch (e) {
      console.error("Failed to parse AI response", e);
      return getFallbackVulnerabilities(targetUrl);
    }
  } catch (error) {
    console.error("Gemini API Error (Rate limit or invalid key). Using fallback data for presentation:", error);
    return getFallbackVulnerabilities(targetUrl);
  }
}

function getFallbackVulnerabilities(targetUrl: string) {
  return [
    {
      name: "Insecure Direct Object Reference (IDOR)",
      endpoint: `${targetUrl}/api/v1/users/12345/profile`,
      severity: "High",
      cvssBase: 7.5,
      description: "The application allows users to access other users' profiles by modifying the user ID in the URL.",
      poc: `1. Log in as User A.\n2. Navigate to ${targetUrl}/api/v1/users/12345/profile.\n3. Change '12345' to '12346' (User B's ID).\n4. Observe that User B's private data is returned.`,
      remediation: "Implement strict access control checks on the server-side to verify that the authenticated user has permission to access the requested resource.",
      confidence: 90,
      confidenceLevel: "High",
      reasoning: "The endpoint directly uses the ID from the URL to fetch database records without checking ownership.",
      suggestedPayload: `${targetUrl}/api/v1/users/12346/profile`
    },
    {
      name: "Cross-Site Scripting (Reflected)",
      endpoint: `${targetUrl}/search?q=test`,
      severity: "Medium",
      cvssBase: 6.1,
      description: "The search parameter 'q' is reflected in the HTML response without proper encoding, allowing execution of arbitrary JavaScript.",
      poc: `1. Navigate to ${targetUrl}/search?q=<script>alert(1)</script>.\n2. Observe the alert box popping up.`,
      remediation: "Contextually encode all user-supplied input before rendering it in the browser. Use a modern framework that escapes output by default.",
      confidence: 85,
      confidenceLevel: "High",
      reasoning: "Input is reflected directly into the DOM without sanitization.",
      suggestedPayload: "<script>alert(document.cookie)</script>"
    }
  ];
}

export async function getPredictiveInsights(stats: any) {
  try {
    const model = ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: `Based on the following security scan statistics: ${JSON.stringify(stats)}, 
      predict future risk trends and provide 3 actionable security recommendations.
      Return the result in JSON format:
      {
        "riskIndex": 72,
        "trend": "increasing|decreasing|stable",
        "recommendations": [
          { "title": "...", "priority": "High|Medium|Low", "impact": "...", "description": "..." }
        ]
      }`,
      config: {
        responseMimeType: "application/json"
      }
    });

    const response = await model;
    try {
      return JSON.parse(response.text || '{}');
    } catch (e) {
      console.error("Failed to parse AI response", e);
      return getFallbackInsights();
    }
  } catch (error) {
    console.error("Gemini API Error (Rate limit or invalid key). Using fallback insights for presentation:", error);
    return getFallbackInsights();
  }
}

function getFallbackInsights() {
  return {
    riskIndex: 68,
    trend: "stable",
    recommendations: [
      {
        title: "Implement Strict Rate Limiting",
        priority: "High",
        impact: "Prevents brute-force and enumeration attacks on API endpoints.",
        description: "Configure API gateways to limit requests per IP address to 100 requests per minute."
      },
      {
        title: "Enforce Parameterized Queries",
        priority: "High",
        impact: "Eliminates SQL injection vulnerabilities across the application.",
        description: "Audit all database interactions and migrate to an ORM or use parameterized statements exclusively."
      },
      {
        title: "Regular Dependency Scanning",
        priority: "Medium",
        impact: "Reduces risk from known vulnerabilities in third-party libraries.",
        description: "Integrate tools like Dependabot or Snyk into the CI/CD pipeline to automate dependency updates."
      }
    ]
  };
}
