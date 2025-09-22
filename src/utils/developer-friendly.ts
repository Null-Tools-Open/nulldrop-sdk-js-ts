// Developer-friendly utilities and helpers

export class Environment {
  static detect() {
    const isBrowser = typeof window !== 'undefined' && typeof window.document !== 'undefined';
    const isNode = typeof process !== 'undefined' && process.versions && process.versions.node;
    const isWorker = typeof (globalThis as any).importScripts === 'function' && typeof navigator !== 'undefined';
    
    return {
      isBrowser,
      isNode: !!isNode,
      isWorker,
      hasFormData: typeof FormData !== 'undefined',
      hasFetch: typeof fetch !== 'undefined',
      platform: isBrowser ? 'browser' : isNode ? 'node' : isWorker ? 'worker' : 'unknown'
    };
  }

  static getSmartDefaults() {
    const env = this.detect();
    
    return {
      timeout: env.isBrowser ? 30000 : 60000, 
      retryAttempts: env.isBrowser ? 2 : 3, 
      apiVersion: 'v1' as const,
      baseUrl: 'https://nulldrop.xyz/api',
      ...(env.isNode && {
        keepAlive: true,
      }),
      ...(env.isBrowser && {
        credentials: 'omit' as const,
      })
    };
  }
}

export class Logger {
  private enabled: boolean;
  private prefix: string;

  constructor(enabled = false, prefix = '[NullDropSDK]') {
    this.enabled = enabled;
    this.prefix = prefix;
  }

  enable() {
    this.enabled = true;
  }

  disable() {
    this.enabled = false;
  }

  log(message: string, ...args: any[]) {
    if (!this.enabled) return;
    console.log(`${this.prefix} ${message}`, ...args);
  }

  info(message: string, ...args: any[]) {
    if (!this.enabled) return;
    console.info(`${this.prefix} ℹ️ ${message}`, ...args);
  }

  warn(message: string, ...args: any[]) {
    if (!this.enabled) return;
    console.warn(`${this.prefix} ⚠️ ${message}`, ...args);
  }

  error(message: string, ...args: any[]) {
    if (!this.enabled) return;
    console.error(`${this.prefix} ❌ ${message}`, ...args);
  }

  debug(message: string, ...args: any[]) {
    if (!this.enabled) return;
    console.debug(`${this.prefix} 🐛 ${message}`, ...args);
  }

  time(label: string) {
    if (!this.enabled) return;
    console.time(`${this.prefix} ⏱️ ${label}`);
  }

  timeEnd(label: string) {
    if (!this.enabled) return;
    console.timeEnd(`${this.prefix} ⏱️ ${label}`);
  }

  request(method: string, url: string, options?: any) {
    if (!this.enabled) return;
    this.log(`→ ${method} ${url}`, options);
  }

  response(status: number, url: string, data?: any) {
    if (!this.enabled) return;
    const emoji = status >= 200 && status < 300 ? '✅' : '❌';
    this.log(`${emoji} ${status} ${url}`, data);
  }
}

export class SimpleCache<T = any> {
  private cache = new Map<string, { data: T; expires: number }>();
  private maxSize: number;
  private ttl: number;

  constructor(maxSize = 100, ttl = 60000) {
    this.maxSize = maxSize;
    this.ttl = ttl;
  }

  set(key: string, data: T, customTtl?: number): void {
    if (this.cache.size >= this.maxSize) {
      const firstKey = this.cache.keys().next().value;
      if (firstKey) {
        this.cache.delete(firstKey);
      }
    }

    const expires = Date.now() + (customTtl || this.ttl);
    this.cache.set(key, { data, expires });
  }

  get(key: string): T | null {
    const item = this.cache.get(key);
    
    if (!item) {
      return null;
    }

    if (Date.now() > item.expires) {
      this.cache.delete(key);
      return null;
    }

    return item.data;
  }

  has(key: string): boolean {
    return this.get(key) !== null;
  }

  delete(key: string): boolean {
    return this.cache.delete(key);
  }

  clear(): void {
    this.cache.clear();
  }

  size(): number {
    this.cleanExpired();
    return this.cache.size;
  }

  private cleanExpired(): void {
    const now = Date.now();
    for (const [key, item] of this.cache.entries()) {
      if (now > item.expires) {
        this.cache.delete(key);
      }
    }
  }
}

export function detectApiKey(): string | undefined {
  if (typeof process !== 'undefined' && process.env) {
    return process.env.NULLDROP_API_KEY || 
           process.env.NULLDROP_TOKEN || 
           process.env.NULL_DROP_API_KEY;
  }

  if (typeof localStorage !== 'undefined') {
    try {
      return localStorage.getItem('nulldrop_api_key') || 
             localStorage.getItem('nulldrop-api-key') || 
             undefined;
    } catch {
    }
  }

  return undefined;
}

export function getFileTypeFromExtension(filename: string): string {
  const ext = filename.toLowerCase().split('.').pop();
  
  const mimeTypes: Record<string, string> = {
    'txt': 'text/plain',
    'md': 'text/markdown',
    'html': 'text/html',
    'css': 'text/css',
    'js': 'text/javascript',
    'json': 'application/json',
    'pdf': 'application/pdf',
    'jpg': 'image/jpeg',
    'jpeg': 'image/jpeg',
    'png': 'image/png',
    'gif': 'image/gif',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    'mp4': 'video/mp4',
    'webm': 'video/webm',
    'mp3': 'audio/mpeg',
    'wav': 'audio/wav',
    'zip': 'application/zip',
    'tar': 'application/x-tar',
    'gz': 'application/gzip'
  };

  return mimeTypes[ext || ''] || 'application/octet-stream';
}

// URL helpers
export function isValidUrl(string: string): boolean {
  try {
    new URL(string);
    return true;
  } catch {
    return false;
  }
}

// Format helpers
export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  let size = bytes;
  let unitIndex = 0;

  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024;
    unitIndex++;
  }

  return `${size.toFixed(1)} ${units[unitIndex]}`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  if (ms < 60000) return `${(ms / 1000).toFixed(1)}s`;
  if (ms < 3600000) return `${(ms / 60000).toFixed(1)}m`;
  return `${(ms / 3600000).toFixed(1)}h`;
}