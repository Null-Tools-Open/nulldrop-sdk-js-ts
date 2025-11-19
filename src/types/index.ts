// Core types and interfaces for Null Drop SDK

export interface ClientConfig {
  apiKey?: string; 
  baseUrl?: string;
  apiVersion?: 'v1' | 'v2';
  retryAttempts?: number;
  timeout?: number;
  debug?: boolean; 
}

export interface RequestConfig {
  method: 'GET' | 'POST' | 'DELETE';
  url: string;
  headers: Record<string, string> | undefined;
  body: FormData | string | undefined;
  timeout: number | undefined;
}

export interface ApiResponse<T = any> {
  success: boolean;
  data: T;
  error?: string;
  code?: string;
}

export interface UploadResponse {
  id: string;
  filename: string;
  size: number;
  mimeType: string;
  downloadUrl: string;
  shareUrl: string;
  uploadedAt: string;
  // v2 API new fields
  isPublic?: boolean;
  _perf?: number;
}

export interface FileDetails {
  id: string;
  filename: string;
  originalName?: string;
  size: number;
  mimeType: string;
  downloadUrl: string;
  shareUrl: string;
  downloadCount: number;
  uploadedAt: string;
  updatedAt: string;
  expiresAt: string | null;
  // v2 API new fields
  isPublic?: boolean;
}

export interface ListFilesResponse {
  files: FileDetails[];
  pagination?: {
    page: number;
    limit: number;
    total: number;
    hasNext: boolean;
    hasPrev: boolean;
  };
}

export interface ListOptions {
  page?: number;
  limit?: number;
}

export interface DeleteResponse {
  message: string;
}

export interface ErrorResponse {
  error: string;
  code: string;
  details?: any;
}

export interface RateLimitInfo {
  limit: number;
  remaining: number;
  reset: number;
}

export interface RetryOptions {
  maxRetries: number;
  baseDelay: number;
  maxDelay: number;
  backoffFactor: number;
}

// v2 API specific types
export interface UploadOptions {
  isPublic?: boolean;
}

export interface BulkUploadOptions extends UploadOptions {
  maxConcurrent?: number;
}

export interface BulkUploadResult {
  successful: UploadResponse[];
  failed: Array<{
    file: File;
    error: string;
  }>;
  totalUploaded: number;
  totalFailed: number;
}

export interface BulkDeleteOptions {
  maxConcurrent?: number;
}

export interface BulkDeleteResult {
  successful: string[];
  failed: Array<{
    fileId: string;
    error: string;
  }>;
  totalDeleted: number;
  totalFailed: number;
}