// Utility functions for the SDK

export function sleep(ms: number): Promise<void> {
  return new Promise(resolve => setTimeout(resolve, ms));
}

export function calculateBackoffDelay(
  attempt: number,
  baseDelay: number = 1000,
  maxDelay: number = 30000,
  backoffFactor: number = 2
): number {
  const delay = Math.min(baseDelay * Math.pow(backoffFactor, attempt), maxDelay);
  return delay + Math.random() * 1000;
}

export function isFile(obj: any): obj is File {
  return obj instanceof File;
}

export function isBlob(obj: any): obj is Blob {
  return obj instanceof Blob;
}

export function validateFile(file: unknown): asserts file is File {
  if (!isFile(file)) {
    throw new Error('Expected a File object');
  }
  
  if (file.size === 0) {
    throw new Error('File cannot be empty');
  }
}

export function validateApiKey(apiKey: unknown): asserts apiKey is string {
  if (typeof apiKey !== 'string' || apiKey.trim().length === 0) {
    throw new Error('API key must be a non-empty string');
  }
}

export function parseRateLimitHeaders(headers: Headers) {
  return {
    limit: parseInt(headers.get('x-ratelimit-limit') || '0', 10),
    remaining: parseInt(headers.get('x-ratelimit-remaining') || '0', 10),
    reset: parseInt(headers.get('x-ratelimit-reset') || '0', 10),
  };
}

export function sanitizeFileName(fileName: string): string {
  return fileName.replace(/[^a-zA-Z0-9.-]/g, '_');
}