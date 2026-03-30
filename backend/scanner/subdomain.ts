export async function scanSubdomains(target: string): Promise<string[]> {
  console.log(`Scanning subdomains for ${target}...`);
  try {
    let domain = target;
    if (domain.startsWith('http://') || domain.startsWith('https://')) {
      domain = new URL(domain).hostname;
    }
    if (domain.startsWith('www.')) {
      domain = domain.slice(4);
    }

    const response = await fetch(`https://crt.sh/?q=%.${domain}&output=json`);
    if (!response.ok) return [];

    const data = await response.json();
    const subdomains = new Set<string>();

    if (Array.isArray(data)) {
      for (const entry of data) {
        if (entry.name_value) {
          const names = entry.name_value.split('\n');
          for (const name of names) {
            const cleanName = name.trim().toLowerCase();
            if (cleanName && cleanName !== domain && !cleanName.includes('*')) {
              subdomains.add(cleanName);
            }
          }
        }
      }
    }
    return Array.from(subdomains);
  } catch (error) {
    console.error(`Error scanning subdomains for ${target}:`, error);
    return [];
  }
}
