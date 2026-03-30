import axios from 'axios';
import axiosRetry from 'axios-retry';
import * as cheerio from 'cheerio';
import { URL } from 'url';
import _ from 'lodash';

// Configure axios-retry for global axios or a specific instance
axiosRetry(axios, { 
  retries: 2, 
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || error.code === 'ECONNABORTED';
  }
});

export interface Endpoint {
  url: string;
  method: string;
  params: { name: string; type: 'query' | 'body' | 'header' }[];
  source: 'html' | 'js' | 'brute';
}

export class Crawler {
  private visited = new Set<string>();
  private endpoints: Map<string, Endpoint> = new Map();
  private baseUrl: string;
  private maxDepth: number;
  private domain: string;
  private techStack: Set<string> = new Set();
  private maxPages: number;
  private onLog?: (message: string) => void;
  private isStopped = false;

  constructor(baseUrl: string, maxDepth = 3, maxPages = 50, onLog?: (message: string) => void) {
    this.baseUrl = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`;
    this.maxDepth = maxDepth;
    this.maxPages = maxPages;
    this.domain = new URL(this.baseUrl).hostname;
    this.onLog = onLog;
  }

  stop() {
    this.isStopped = true;
  }

  async crawl(url = this.baseUrl, depth = 0): Promise<{ endpoints: Endpoint[], techStack: string[] }> {
    if (this.isStopped || depth > this.maxDepth || this.visited.has(url) || this.visited.size >= this.maxPages) {
      return { endpoints: Array.from(this.endpoints.values()), techStack: Array.from(this.techStack) };
    }

    this.visited.add(url);
    const logMsg = `[Recon] Analyzing: ${url} (Depth: ${depth}, Pages: ${this.visited.size}/${this.maxPages})`;
    console.log(logMsg);
    if (this.onLog) this.onLog(logMsg);

    try {
      const response = await axios.get(url, {
        timeout: 15000, // Increased timeout to handle slow targets
        maxRedirects: 5,
        validateStatus: (status) => (status < 500 && status !== 403) || status === 999, // Accept 999 (LinkedIn block) but throw on 403 (WAF)
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
          'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,image/apng,*/*;q=0.8,application/signed-exchange;v=b3;q=0.7',
          'Accept-Language': 'en-US,en;q=0.9',
          'Cache-Control': 'no-cache',
          'Pragma': 'no-cache',
          'Upgrade-Insecure-Requests': '1',
          'Sec-Fetch-Dest': 'document',
          'Sec-Fetch-Mode': 'navigate',
          'Sec-Fetch-Site': 'none',
          'Sec-Fetch-User': '?1'
        }
      });

      if (response.status === 999 || (typeof response.data === 'string' && response.data.includes('_0x'))) {
        const msg = `[!] ANTI-BOT DETECTED: ${url} is blocking automated requests (Status 999/Challenge).`;
        console.warn(msg);
        if (this.onLog) this.onLog(msg);
        return { endpoints: Array.from(this.endpoints.values()), techStack: Array.from(this.techStack) };
      }

      // 1. Tech Fingerprinting
      this.fingerprint(response.headers, response.data);

      if (typeof response.data !== 'string') {
        return { endpoints: Array.from(this.endpoints.values()), techStack: Array.from(this.techStack) };
      }

      const $ = cheerio.load(response.data);
      const links: string[] = [];

      // 2. Extract Links & JS Endpoints
      $('a[href]').each((_, el) => {
        const href = $(el).attr('href');
        if (href) this.processUrl(href, url, links);
      });

      // 3. JS Parser: Extract endpoints from script tags and external JS
      const scripts: string[] = [];
      $('script[src]').each((_, el) => {
        const src = $(el).attr('src');
        if (src) scripts.push(src);
      });

      // Extract from inline scripts
      $('script:not([src])').each((_, el) => {
        this.extractEndpointsFromJS($(el).html() || '', url);
      });

      // 4. Extract Forms
      $('form').each((_, el) => {
        this.extractForm($(el), url);
      });

      // Recursive crawl
      const nextLinks = _.uniq(links);
      const chunks = _.chunk(nextLinks, 3);
      for (const chunk of chunks) {
        await Promise.allSettled(chunk.map(link => this.crawl(link, depth + 1)));
      }

    } catch (error: any) {
      let msg = `[Recon] Error analyzing ${url}: ${error.message}`;
      if (error.response?.status === 999 || error.response?.status === 403) {
        msg = `[!] ACCESS DENIED: ${url} is blocking the scanner (Status ${error.response.status}).`;
      }
      console.error(msg);
      if (this.onLog) this.onLog(msg);
    }

    return { 
      endpoints: Array.from(this.endpoints.values()), 
      techStack: Array.from(this.techStack) 
    };
  }

  private fingerprint(headers: any, body: any) {
    const server = headers['server'] || '';
    const xPoweredBy = headers['x-powered-by'] || '';
    
    if (server.includes('nginx')) this.techStack.add('Nginx');
    if (server.includes('Apache')) this.techStack.add('Apache');
    if (xPoweredBy.includes('Express')) this.techStack.add('Express.js');
    if (body.includes('react')) this.techStack.add('React');
    if (body.includes('next.js')) this.techStack.add('Next.js');
    if (body.includes('wp-content')) this.techStack.add('WordPress');
    if (body.includes('drupal')) this.techStack.add('Drupal');
    if (body.includes('joomla')) this.techStack.add('Joomla');
    if (body.includes('laravel')) this.techStack.add('Laravel');
    if (body.includes('django')) this.techStack.add('Django');
    if (body.includes('flask')) this.techStack.add('Flask');
    if (body.includes('express')) this.techStack.add('Express.js');
    if (body.includes('spring boot')) this.techStack.add('Spring Boot');
    if (body.includes('ruby on rails')) this.techStack.add('Ruby on Rails');
    if (body.includes('asp.net')) this.techStack.add('ASP.NET');
    if (body.includes('firebase')) this.techStack.add('Firebase');
    if (body.includes('supabase')) this.techStack.add('Supabase');
    if (body.includes('graphql')) this.techStack.add('GraphQL');
    if (body.includes('apollo')) this.techStack.add('Apollo');
    if (body.includes('tailwind')) this.techStack.add('Tailwind CSS');
    if (body.includes('bootstrap')) this.techStack.add('Bootstrap');
    if (body.includes('jquery')) this.techStack.add('jQuery');
    if (body.includes('vue.js')) this.techStack.add('Vue.js');
    if (body.includes('angular')) this.techStack.add('Angular');
    if (body.includes('svelte')) this.techStack.add('Svelte');
  }

  private processUrl(href: string, baseUrl: string, links: string[]) {
    try {
      const absoluteUrl = new URL(href, baseUrl);
      if (absoluteUrl.hostname === this.domain) {
        absoluteUrl.hash = '';
        const normalized = absoluteUrl.toString();
        links.push(normalized);

        const params = Array.from(absoluteUrl.searchParams.keys()).map(name => ({
          name,
          type: 'query' as const
        }));

        const key = `GET:${absoluteUrl.origin}${absoluteUrl.pathname}`;
        if (!this.endpoints.has(key) || params.length > 0) {
          this.endpoints.set(key, {
            url: `${absoluteUrl.origin}${absoluteUrl.pathname}`,
            method: 'GET',
            params,
            source: 'html'
          });
        }
      }
    } catch (e) {}
  }

  private extractEndpointsFromJS(content: string, baseUrl: string) {
    // Regex for potential API endpoints: /api/v1/..., fetch('/...'), axios.get('...')
    const patterns = [
      /['"](\/api\/[a-zA-Z0-9\/\-_?&=]+)['"]/g,
      /fetch\(['"]([a-zA-Z0-9\/\-_?&=]+)['"]/g,
      /axios\.(?:get|post|put|delete)\(['"]([a-zA-Z0-9\/\-_?&=]+)['"]/g
    ];

    patterns.forEach(regex => {
      let match;
      while ((match = regex.exec(content)) !== null) {
        const path = match[1];
        try {
          const fullUrl = new URL(path, baseUrl);
          if (fullUrl.hostname === this.domain) {
            const key = `JS:${fullUrl.origin}${fullUrl.pathname}`;
            if (!this.endpoints.has(key)) {
              this.endpoints.set(key, {
                url: `${fullUrl.origin}${fullUrl.pathname}`,
                method: 'GET', // Default to GET for JS discovery
                params: Array.from(fullUrl.searchParams.keys()).map(n => ({ name: n, type: 'query' })),
                source: 'js'
              });
            }
          }
        } catch (e) {}
      }
    });
  }

  private extractForm(form: any, url: string) {
    const action = form.attr('action') || '';
    const method = (form.attr('method') || 'GET').toUpperCase();
    
    try {
      const formUrl = new URL(action, url);
      if (formUrl.hostname !== this.domain) return;

      const params: { name: string; type: 'query' | 'body' | 'header' }[] = [];
      form.find('input, select, textarea').each((_: any, inputEl: any) => {
        const input = cheerio.load(inputEl)('input, select, textarea');
        const name = input.attr('name');
        if (name) {
          params.push({
            name,
            type: method === 'POST' ? 'body' : 'query'
          });
        }
      });

      const key = `${method}:${formUrl.origin}${formUrl.pathname}`;
      const existing = this.endpoints.get(key);
      
      if (!existing) {
        this.endpoints.set(key, {
          url: `${formUrl.origin}${formUrl.pathname}`,
          method,
          params,
          source: 'html'
        });
      } else {
        const existingNames = new Set(existing.params.map(p => p.name));
        params.forEach(p => {
          if (!existingNames.has(p.name)) existing.params.push(p);
        });
      }
    } catch (e) {}
  }
}
