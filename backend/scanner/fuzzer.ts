import axios, { AxiosResponse } from 'axios';
import axiosRetry from 'axios-retry';
import _ from 'lodash';

// Configure axios-retry for the fuzzer
axiosRetry(axios, { 
  retries: 2, 
  retryDelay: axiosRetry.exponentialDelay,
  retryCondition: (error) => {
    return axiosRetry.isNetworkOrIdempotentRequestError(error) || error.code === 'ECONNABORTED';
  }
});

export interface FuzzResult {
  payload: string;
  response: AxiosResponse;
  hasDifference: boolean;
  diffDetails: string;
}

export class Fuzzer {
  static async makeRequest(
    url: string,
    method: string,
    params: { name: string; type: 'query' | 'body' | 'header' }[],
    payloads: Record<string, string>,
    customHeaders: Record<string, string> = {}
  ): Promise<AxiosResponse | null> {
    try {
      const query: Record<string, string> = {};
      const body: Record<string, string> = {};
      const headers: Record<string, string> = {
        'User-Agent': 'AutoVuln-AI/2.5.0 (Enterprise DAST Fuzzer)',
        ...customHeaders
      };

      params.forEach(p => {
        const value = payloads[p.name] || 'test';
        if (p.type === 'query') query[p.name] = value;
        if (p.type === 'body') body[p.name] = value;
        if (p.type === 'header') headers[p.name] = value;
      });

      const urlObj = new URL(url);
      Object.entries(query).forEach(([k, v]) => urlObj.searchParams.set(k, v));

      return await axios({
        method,
        url: urlObj.toString(),
        data: method === 'POST' ? body : undefined,
        headers,
        timeout: 20000,
        maxRedirects: 5,
        validateStatus: () => true
      });
    } catch (e: any) {
      if (e.code !== 'ERR_INVALID_CHAR') {
        console.error(`[Fuzzer] Request failed: ${url}`, e.message || e);
      }
      return null;
    }
  }

  static mutatePayload(payload: string): string[] {
    return [
      payload,
      encodeURIComponent(payload),
      Buffer.from(payload).toString('base64'),
      payload.toUpperCase(),
      payload.toLowerCase(),
      encodeURIComponent(encodeURIComponent(payload))
    ];
  }

  static async runConcurrent(tasks: (() => Promise<any>)[], limit = 5) {
    const results: any[] = [];
    const chunks = _.chunk(tasks, limit);
    for (const chunk of chunks) {
      const chunkResults = await Promise.allSettled(chunk.map(task => task()));
      results.push(...chunkResults.map(r => r.status === 'fulfilled' ? r.value : null));
    }
    return results;
  }

  static compareResponses(r1: AxiosResponse, r2: AxiosResponse) {
    const statusDiff = r1.status !== r2.status;
    const lengthDiff = Math.abs(JSON.stringify(r1.data).length - JSON.stringify(r2.data).length) > 50;
    const bodyDiff = JSON.stringify(r1.data) !== JSON.stringify(r2.data);
    
    let details = '';
    if (statusDiff) details += `Status: ${r1.status} -> ${r2.status}. `;
    if (lengthDiff) details += `Length: ${JSON.stringify(r1.data).length} -> ${JSON.stringify(r2.data).length}. `;
    if (bodyDiff) details += `Body changed. `;

    return {
      hasDifference: statusDiff || lengthDiff || bodyDiff,
      details
    };
  }
}
