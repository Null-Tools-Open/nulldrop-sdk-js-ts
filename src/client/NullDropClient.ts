// Main Null Drop SDK Client

import { HttpClient } from '../http';
import { 
  ClientConfig, 
  UploadResponse, 
  FileDetails, 
  ListFilesResponse, 
  ListOptions, 
  DeleteResponse,
  UploadOptions,
  BulkUploadOptions,
  BulkUploadResult,
  BulkDeleteOptions,
  BulkDeleteResult
} from '../types';
import { 
  validateApiKey, 
  validateFile 
} from '../utils';
import { Environment, Logger, SimpleCache, detectApiKey } from '../utils/developer-friendly';
import { ValidationError } from '../errors';
import { FluentUploadResult } from './FluentWrappers';
import { DeveloperHelpers } from './DeveloperHelpers';

export class NullDropClient {
  private readonly httpClient: HttpClient;
  private readonly apiVersion: string;
  private readonly logger: Logger;
  private readonly cache: SimpleCache;
  public readonly helpers: DeveloperHelpers;

  constructor(config: ClientConfig) {
    // Auto-detect API key if not provided
    const apiKey = config.apiKey || detectApiKey();
    if (!apiKey) {
      throw new ValidationError('API key is required. Set it in config or environment variable NULLDROP_API_KEY');
    }

    // Validate required configuration
    validateApiKey(apiKey);

    // Detect environment and apply smart defaults
    const env = Environment.detect();
    const smartDefaults = Environment.getSmartDefaults();
    
    // Set API version (default to v1)
    this.apiVersion = config.apiVersion || smartDefaults.apiVersion;

    // Initialize logger
    const debugMode = typeof config.debug === 'boolean' ? config.debug : false;
    this.logger = new Logger(debugMode);
    
    if (debugMode) {
      this.logger.info('Environment detected:', env);
      this.logger.info('Using smart defaults:', smartDefaults);
    }

    // Initialize cache
    this.cache = new SimpleCache(100, 60000); // 100 items, 1 minute TTL

    // Initialize HTTP client with configuration
    this.httpClient = new HttpClient(
      config.baseUrl || smartDefaults.baseUrl,
      this.apiVersion,
      apiKey,
      config.timeout || smartDefaults.timeout,
      {
        maxRetries: config.retryAttempts || smartDefaults.retryAttempts,
      }
    );

    // Initialize developer helpers
    this.helpers = new DeveloperHelpers(this, debugMode);

    this.logger.info(`NullDropClient initialized with API ${this.apiVersion}`);
  }

  /**
   * Get the current API version being used
   * @returns The API version (v1, v2, etc.)
   */
  getApiVersion(): string {
    return this.apiVersion;
  }

  /**
   * Upload a file to Null Drop (enhanced with fluent API)
   * @param file - File object to upload
   * @param options - Upload options (v2 API supports isPublic parameter)
   * @returns Promise with enhanced upload response
   */
  async upload(file: File, options?: UploadOptions): Promise<FluentUploadResult> {
    this.logger.time('upload');
    
    validateFile(file);
    
    this.logger.info(`Uploading file: ${file.name} (${file.size} bytes)`);

    const formData = new FormData();
    formData.append('file', file);
    
    // Add v2 API options if provided and using v2
    if (options?.isPublic !== undefined && this.apiVersion === 'v2') {
      formData.append('isPublic', options.isPublic.toString());
      this.logger.info(`Setting isPublic: ${options.isPublic}`);
    }

    const response = await this.httpClient.post<UploadResponse>(
      '/upload',
      formData
    );

    this.logger.timeEnd('upload');

    if (!response.success) {
      throw new ValidationError('Upload failed');
    }

    this.logger.info(`Upload successful: ${response.data.id}`);
    return new FluentUploadResult(this, response.data);
  }

  /**
   * List uploaded files with pagination
   * @param options - Pagination options (page, limit)
   * @returns Promise with list of files and pagination info
   */
  async listFiles(options: ListOptions = {}): Promise<ListFilesResponse> {
    const { page = 1, limit = 10 } = options;

    // Validate pagination parameters
    if (page < 1) {
      throw new ValidationError('Page must be greater than 0');
    }
    if (limit < 1 || limit > 100) {
      throw new ValidationError('Limit must be between 1 and 100');
    }

    const queryParams = new URLSearchParams({
      page: page.toString(),
      limit: limit.toString(),
    });

    const response = await this.httpClient.get<ListFilesResponse>(
      `/files?${queryParams.toString()}`
    );

    if (!response.success) {
      throw new ValidationError('Failed to list files');
    }

    return response.data;
  }

  /**
   * Get details of a specific file
   * @param fileId - Unique identifier of the file
   * @returns Promise with detailed file information
   */
  async getFile(fileId: string): Promise<FileDetails> {
    if (!fileId || typeof fileId !== 'string' || fileId.trim().length === 0) {
      throw new ValidationError('File ID must be a non-empty string');
    }

    const response = await this.httpClient.get<FileDetails>(
      `/files/${encodeURIComponent(fileId)}`
    );

    if (!response.success) {
      throw new ValidationError('Failed to get file details');
    }

    return response.data;
  }

  /**
   * Delete a file permanently
   * @param fileId - Unique identifier of the file to delete
   * @returns Promise with deletion confirmation
   */
  async deleteFile(fileId: string): Promise<DeleteResponse> {
    if (!fileId || typeof fileId !== 'string' || fileId.trim().length === 0) {
      throw new ValidationError('File ID must be a non-empty string');
    }

    const response = await this.httpClient.delete<DeleteResponse>(
      `/files/${encodeURIComponent(fileId)}`
    );

    if (!response.success) {
      throw new ValidationError('Failed to delete file');
    }

    // Handle case where response.data might be a string or object
    if (typeof response.data === 'string') {
      return { message: response.data };
    }

    return response.data || { message: 'File deleted successfully' };
  }

  /**
   * Get file download URL
   * @param fileId - Unique identifier of the file
   * @returns Direct download URL
   */
  async getDownloadUrl(fileId: string): Promise<string> {
    const fileDetails = await this.getFile(fileId);
    return fileDetails.downloadUrl;
  }

  /**
   * Get file share URL
   * @param fileId - Unique identifier of the file
   * @returns Shareable URL
   */
  async getShareUrl(fileId: string): Promise<string> {
    const fileDetails = await this.getFile(fileId);
    return fileDetails.shareUrl;
  }

  /**
   * Check if a file exists
   * @param fileId - Unique identifier of the file
   * @returns True if file exists, false otherwise
   */
  async fileExists(fileId: string): Promise<boolean> {
    try {
      await this.getFile(fileId);
      return true;
    } catch (error) {
      // If it's a file not found error, return false
      if ((error as any)?.code === 'FILE_NOT_FOUND') {
        return false;
      }
      // Re-throw other errors
      throw error;
    }
  }

  /**
   * Get total count of uploaded files
   * @returns Promise with total file count
   */
  async getFileCount(): Promise<number> {
    const response = await this.listFiles({ page: 1, limit: 1 });
    return response.pagination?.total || 0;
  }

  // v2 API Methods

  /**
   * Upload multiple files in bulk (v2 API only)
   * @param files - Array of File objects to upload
   * @param options - Bulk upload options
   * @returns Promise with bulk upload results
   */
  async uploadBulk(files: File[], options?: BulkUploadOptions): Promise<BulkUploadResult> {
    if (this.apiVersion !== 'v2') {
      throw new ValidationError('Bulk upload is only available in API v2');
    }

    if (!Array.isArray(files) || files.length === 0) {
      throw new ValidationError('Files array must contain at least one file');
    }

    this.logger.time('bulkUpload');
    this.logger.info(`Starting bulk upload of ${files.length} files`);

    const maxConcurrent = options?.maxConcurrent || 3;
    const successful: UploadResponse[] = [];
    const failed: Array<{ file: File; error: string }> = [];

    // Process files in batches to avoid overwhelming the server
    for (let i = 0; i < files.length; i += maxConcurrent) {
      const batch = files.slice(i, i + maxConcurrent);
      const promises = batch.map(async (file) => {
        try {
          const uploadOptions = options?.isPublic !== undefined ? { isPublic: options.isPublic } : undefined;
          const result = await this.upload(file, uploadOptions);
          return { success: true as const, data: result, file };
        } catch (error) {
          return { 
            success: false as const, 
            error: error instanceof Error ? error.message : 'Unknown error', 
            file 
          };
        }
      });

      const results = await Promise.all(promises);
      
      results.forEach((result) => {
        if (result.success) {
          // Convert FluentUploadResult to UploadResponse
          const uploadResponse: UploadResponse = {
            id: result.data.id,
            filename: result.data.filename,
            size: result.data.size,
            mimeType: result.data.mimeType,
            downloadUrl: result.data.downloadUrl,
            shareUrl: result.data.shareUrl,
            uploadedAt: result.data.uploadedAt,
          };
          successful.push(uploadResponse);
        } else {
          failed.push({ file: result.file, error: result.error });
        }
      });
    }

    this.logger.timeEnd('bulkUpload');
    this.logger.info(`Bulk upload completed: ${successful.length} successful, ${failed.length} failed`);

    return {
      successful,
      failed,
      totalUploaded: successful.length,
      totalFailed: failed.length,
    };
  }

  /**
   * Delete multiple files in bulk (v2 API only)
   * @param fileIds - Array of file IDs to delete
   * @param options - Bulk delete options
   * @returns Promise with bulk delete results
   */
  async deleteBulk(fileIds: string[], options?: BulkDeleteOptions): Promise<BulkDeleteResult> {
    if (this.apiVersion !== 'v2') {
      throw new ValidationError('Bulk delete is only available in API v2');
    }

    if (!Array.isArray(fileIds) || fileIds.length === 0) {
      throw new ValidationError('File IDs array must contain at least one ID');
    }

    // Validate all file IDs
    fileIds.forEach((fileId) => {
      if (!fileId || typeof fileId !== 'string' || fileId.trim().length === 0) {
        throw new ValidationError('All file IDs must be non-empty strings');
      }
    });

    this.logger.time('bulkDelete');
    this.logger.info(`Starting bulk delete of ${fileIds.length} files`);

    const maxConcurrent = options?.maxConcurrent || 5;
    const successful: string[] = [];
    const failed: Array<{ fileId: string; error: string }> = [];

    // Process files in batches
    for (let i = 0; i < fileIds.length; i += maxConcurrent) {
      const batch = fileIds.slice(i, i + maxConcurrent);
      const promises = batch.map(async (fileId) => {
        try {
          await this.deleteFile(fileId);
          return { success: true as const, fileId };
        } catch (error) {
          return { 
            success: false as const, 
            error: error instanceof Error ? error.message : 'Unknown error', 
            fileId 
          };
        }
      });

      const results = await Promise.all(promises);
      
      results.forEach((result) => {
        if (result.success) {
          successful.push(result.fileId);
        } else {
          failed.push({ fileId: result.fileId, error: result.error });
        }
      });
    }

    this.logger.timeEnd('bulkDelete');
    this.logger.info(`Bulk delete completed: ${successful.length} successful, ${failed.length} failed`);

    return {
      successful,
      failed,
      totalDeleted: successful.length,
      totalFailed: failed.length,
    };
  }

  /**
   * Check if current client is using v2 API
   * @returns True if using v2 API, false otherwise
   */
  isV2Api(): boolean {
    return this.apiVersion === 'v2';
  }
}