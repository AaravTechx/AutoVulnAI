import { exec } from 'child_process';
import { promisify } from 'util';
import { Endpoint } from './crawler';

const execAsync = promisify(exec);

export interface ExternalToolResult {
  tool: string;
  rawOutput: string;
  findings: any[];
}

export class ExternalToolBridge {
  /**
   * Runs nmap for accurate port scanning
   */
  static async runNmap(target: string): Promise<number[]> {
    try {
      // -F for fast scan, -oX - for XML output (easier to parse, but let's use simple for now)
      const { stdout } = await execAsync(`nmap -F ${target} | grep "/tcp" | cut -d/ -f1`);
      return stdout.split('\n').filter(Boolean).map(Number);
    } catch (e) {
      console.error('[Bridge] nmap failed:', e);
      return [];
    }
  }

  /**
   * Runs subfinder for deep subdomain discovery
   */
  static async runSubfinder(domain: string): Promise<string[]> {
    try {
      const { stdout } = await execAsync(`subfinder -d ${domain} -silent`);
      return stdout.split('\n').filter(Boolean);
    } catch (e) {
      console.error('[Bridge] subfinder failed:', e);
      return [];
    }
  }

  /**
   * Runs nuclei for template-based vulnerability scanning
   */
  static async runNuclei(target: string): Promise<any[]> {
    try {
      // -jsonl for JSON lines output
      const { stdout } = await execAsync(`nuclei -u ${target} -silent -jsonl`);
      return stdout.split('\n').filter(Boolean).map(line => JSON.parse(line));
    } catch (e) {
      console.error('[Bridge] nuclei failed:', e);
      return [];
    }
  }

  /**
   * Runs sqlmap for advanced SQLi validation
   */
  static async runSqlmap(url: string, param: string): Promise<boolean> {
    try {
      // --batch for non-interactive, --flush-session to avoid cache
      const { stdout } = await execAsync(`sqlmap -u "${url}" -p ${param} --batch --flush-session --level 1 --risk 1`);
      return stdout.includes('is vulnerable');
    } catch (e) {
      console.error('[Bridge] sqlmap failed:', e);
      return false;
    }
  }

  /**
   * Runs ffuf for directory/parameter fuzzing
   */
  static async runFfuf(url: string, wordlist: string = '/usr/share/wordlists/dirb/common.txt'): Promise<string[]> {
    try {
      const { stdout } = await execAsync(`ffuf -u ${url}/FUZZ -w ${wordlist} -silent -mc 200,301`);
      // This would need more complex parsing depending on ffuf output format
      return stdout.split('\n').filter(Boolean);
    } catch (e) {
      console.error('[Bridge] ffuf failed:', e);
      return [];
    }
  }
}
