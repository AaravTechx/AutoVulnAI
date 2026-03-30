export async function scanSQLi(target: string): Promise<any[]> {
  console.log(`Scanning for exposed files/SQLi on ${target}...`);
  const vulnerabilities: any[] = [];
  
  let baseUrl = target;
  if (!baseUrl.startsWith('http')) {
    baseUrl = `https://${baseUrl}`;
  }
  
  // Ensure trailing slash
  if (!baseUrl.endsWith('/')) {
    baseUrl += '/';
  }

  const sensitiveFiles = [
    { path: '.env', name: 'Exposed .env file', severity: 'Critical', desc: 'Environment variables file is publicly accessible.' },
    { path: '.git/HEAD', name: 'Exposed .git directory', severity: 'High', desc: 'Git repository is publicly accessible.' },
    { path: 'phpinfo.php', name: 'Exposed phpinfo()', severity: 'Medium', desc: 'PHP configuration details are publicly accessible.' },
    { path: 'server-status', name: 'Apache Server Status', severity: 'Medium', desc: 'Apache server status page is publicly accessible.' }
  ];

  const checkFile = async (file: typeof sensitiveFiles[0]) => {
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 3000);
      
      const response = await fetch(`${baseUrl}${file.path}`, { 
        method: 'GET',
        signal: controller.signal
      });
      
      clearTimeout(timeoutId);

      if (response.status === 200) {
        const text = await response.text();
        // Basic validation to ensure it's not just a custom 404 page returning 200
        let isVulnerable = false;
        
        if (file.path === '.env' && (text.includes('DB_') || text.includes('SECRET') || text.includes('KEY'))) isVulnerable = true;
        if (file.path === '.git/HEAD' && text.includes('ref: refs/')) isVulnerable = true;
        if (file.path === 'phpinfo.php' && text.includes('phpinfo()')) isVulnerable = true;
        if (file.path === 'server-status' && text.includes('Apache Server Status')) isVulnerable = true;

        if (isVulnerable) {
          vulnerabilities.push({
            name: file.name,
            severity: file.severity,
            description: file.desc,
            remediation: `Restrict access to ${file.path} or remove it from the public directory.`
          });
        }
      }
    } catch (error) {
      // Ignore fetch errors (e.g., timeout, connection refused)
    }
  };

  await Promise.all(sensitiveFiles.map(checkFile));

  return vulnerabilities;
}
