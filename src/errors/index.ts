// Custom error classes for Null Drop SDK

export class NullDropError extends Error {
  public readonly code: string;
  public readonly statusCode: number | undefined;

  constructor(message: string, code: string, statusCode?: number) {
    super(message);
    this.name = 'NullDropError';
    this.code = code;
    this.statusCode = statusCode;
    
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, NullDropError);
    }
  }
}

export class AuthenticationError extends NullDropError {
  constructor(message: string = 'Invalid or inactive API key') {
    super(message, 'UNAUTHORIZED', 401);
    this.name = 'AuthenticationError';
  }
}

export class RateLimitError extends NullDropError {
  public readonly retryAfter: number;
  public readonly limit: number;
  public readonly remaining: number;

  constructor(
    retryAfter: number,
    limit: number,
    remaining: number,
    message: string = 'Rate limit exceeded'
  ) {
    super(message, 'RATE_LIMITED', 429);
    this.name = 'RateLimitError';
    this.retryAfter = retryAfter;
    this.limit = limit;
    this.remaining = remaining;
  }
}

export class FileNotFoundError extends NullDropError {
  constructor(fileId: string) {
    super(`File with ID '${fileId}' not found`, 'FILE_NOT_FOUND', 404);
    this.name = 'FileNotFoundError';
  }
}

export class StorageExceededError extends NullDropError {
  constructor(message: string = 'Storage limit reached') {
    super(message, 'STORAGE_EXCEEDED', 400);
    this.name = 'StorageExceededError';
  }
}

export class InvalidFileTypeError extends NullDropError {
  constructor(fileType: string) {
    super(`File type '${fileType}' not allowed`, 'INVALID_FILE_TYPE', 400);
    this.name = 'InvalidFileTypeError';
  }
}

export class ValidationError extends NullDropError {
  constructor(message: string) {
    super(message, 'VALIDATION_ERROR', 400);
    this.name = 'ValidationError';
  }
}

export class NetworkError extends NullDropError {
  constructor(message: string = 'Network request failed') {
    super(message, 'NETWORK_ERROR');
    this.name = 'NetworkError';
  }
}

export class TimeoutError extends NullDropError {
  constructor(timeout: number) {
    super(`Request timed out after ${timeout}ms`, 'TIMEOUT_ERROR');
    this.name = 'TimeoutError';
  }
}