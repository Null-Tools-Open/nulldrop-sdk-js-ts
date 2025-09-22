// Enhanced types for developer-friendly features

import { FileDetails, UploadResponse } from './index';

export interface FluentUploadResult extends UploadResponse {
  getDetails(): Promise<FileDetails>;
  getShareUrl(): Promise<string>;
  getDownloadUrl(): Promise<string>;
  delete(): Promise<void>;
  exists(): Promise<boolean>;
}

export interface FluentFileDetails extends FileDetails {
  download(): Promise<Response>;
  delete(): Promise<void>;
  getShareUrl(): Promise<string>;
  getDownloadUrl(): Promise<string>;
}

export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
  speed?: number; // bytes per second
  timeRemaining?: number; // seconds
}

export interface UploadOptions {
  onProgress?: (progress: UploadProgress) => void;
  signal?: AbortSignal;
  filename?: string;
  metadata?: Record<string, any>;
}

export interface BulkOperation<T> {
  success: T[];
  errors: Array<{ item: any; error: Error }>;
}

export interface Environment {
  isBrowser: boolean;
  isNode: boolean;
  isWorker: boolean;
  hasFormData: boolean;
  hasFetch: boolean;
}

export interface SmartDefaults {
  timeout: number;
  retryAttempts: number;
  apiVersion: 'v1' | 'v2';
  baseUrl: string;
}

export interface DebugConfig {
  enabled: boolean;
  logRequests: boolean;
  logResponses: boolean;
  logErrors: boolean;
  logTiming: boolean;
}

export interface CacheConfig {
  enabled: boolean;
  ttl: number; 
  maxSize: number; 
}

export interface DeveloperFriendlyConfig {
  baseConfig: ClientConfig;
  debug?: boolean | DebugConfig;
  cache?: boolean | CacheConfig;
  autoDetectEnvironment?: boolean;
}

import { ClientConfig } from './index';