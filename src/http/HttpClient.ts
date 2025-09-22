// Core HTTP client for Null Drop API

import { 
  RequestConfig, 
  ApiResponse, 
  RateLimitInfo, 
  RetryOptions 
} from '../types';
import { 
  NullDropError, 
  AuthenticationError, 
  RateLimitError, 
  NetworkError, 
  TimeoutError 
} from '../errors';
import { 
  sleep, 
  calculateBackoffDelay, 
  parseRateLimitHeaders 
} from '../utils';

export class HttpClient {
  private readonly baseUrl: string;
  private readonly defaultTimeout: number;
  private readonly retryOptions: RetryOptions;
  private readonly defaultHeaders: Record<string, string>;

  constructor(
    baseUrl: string = 'https://nulldrop.xyz/api',
    apiVersion: string = 'v1',
    apiKey: string,
    timeout: number = 30000,
    retryOptions: Partial<RetryOptions> = {}
  ) {
    const cleanBaseUrl = baseUrl.replace(/\/+$/, '');
    this.baseUrl = `${cleanBaseUrl}/${apiVersion}`;
    
    this.defaultTimeout = timeout;
    this.retryOptions = {
      maxRetries: 3,
      baseDelay: 1000,
      maxDelay: 30000,
      backoffFactor: 2,
      ...retryOptions,
    };
    this.defaultHeaders = {
      'Authorization': `Bearer ${apiKey}`,
      'User-Agent': 'nulldrop-sdk/1.0.0',
    };
  }

  async request<T = any>(config: RequestConfig): Promise<ApiResponse<T>> {
    const { method, url, headers, body, timeout } = config;
    const requestTimeout = timeout ?? this.defaultTimeout;
    
    const fullUrl = url.startsWith('http') ? url : `${this.baseUrl}${url}`;
    const requestHeaders = { ...this.defaultHeaders, ...(headers ?? {}) };

    if (body instanceof FormData && requestHeaders['Content-Type']) {
      delete requestHeaders['Content-Type'];
    }

    let lastError: Error | undefined;

    for (let attempt = 0; attempt <= this.retryOptions.maxRetries; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), requestTimeout);

        const fetchOptions: RequestInit = {
          method,
          headers: requestHeaders,
          signal: controller.signal,
        };

        if (body !== undefined) {
          fetchOptions.body = body;
        }

        const response = await fetch(fullUrl, fetchOptions);

        clearTimeout(timeoutId);

        const rateLimitInfo = parseRateLimitHeaders(response.headers);

        if (response.status === 429) {
          const retryAfter = parseInt(response.headers.get('retry-after') || '60', 10);
          
          if (attempt < this.retryOptions.maxRetries) {
            await sleep(retryAfter * 1000);
            continue;
          }
          
          throw new RateLimitError(
            retryAfter,
            rateLimitInfo.limit,
            rateLimitInfo.remaining
          );
        }

        if (response.status === 401) {
          throw new AuthenticationError();
        }

        const responseData = await this.parseResponse<T>(response);

        if (!response.ok) {
          throw this.createErrorFromResponse(response.status, responseData);
        }

        return responseData;

      } catch (error) {
        lastError = error as Error;

        if (
          error instanceof AuthenticationError ||
          error instanceof RateLimitError ||
          (error as any).name === 'AbortError'
        ) {
          throw error;
        }

        if (attempt === this.retryOptions.maxRetries) {
          break;
        }

        const delay = calculateBackoffDelay(
          attempt,
          this.retryOptions.baseDelay,
          this.retryOptions.maxDelay,
          this.retryOptions.backoffFactor
        );
        await sleep(delay);
      }
    }

    if (lastError && lastError.name === 'AbortError') {
      throw new TimeoutError(requestTimeout);
    }

    if (lastError) {
      throw new NetworkError(lastError.message);
    }

    // This should never happen, but just in case ;)
    throw new NetworkError('Unknown error occurred');
  }

  private async parseResponse<T>(response: Response): Promise<ApiResponse<T>> {
    const contentType = response.headers.get('content-type');
    
    if (contentType && contentType.includes('application/json')) {
      try {
        return await response.json();
      } catch {
        throw new NullDropError('Invalid JSON response', 'INVALID_RESPONSE', response.status);
      }
    }
    
    const text = await response.text();
    return {
      success: response.ok,
      data: text as unknown as T,
    };
  }

  private createErrorFromResponse(status: number, data: any): NullDropError {
    const message = data.error || data.message || 'Unknown error';
    const code = data.code || 'UNKNOWN_ERROR';
    
    return new NullDropError(message, code, status);
  }

  async get<T = any>(url: string, headers?: Record<string, string>): Promise<ApiResponse<T>> {
    return this.request<T>({ 
      method: 'GET', 
      url, 
      headers, 
      body: undefined, 
      timeout: undefined 
    });
  }

  async post<T = any>(
    url: string, 
    body?: FormData | string, 
    headers?: Record<string, string>
  ): Promise<ApiResponse<T>> {
    return this.request<T>({ 
      method: 'POST', 
      url, 
      body, 
      headers, 
      timeout: undefined 
    });
  }

  async delete<T = any>(url: string, headers?: Record<string, string>): Promise<ApiResponse<T>> {
    return this.request<T>({ 
      method: 'DELETE', 
      url, 
      headers, 
      body: undefined, 
      timeout: undefined 
    });
  }
}