// Developer-friendly helper methods for common operations

import { FluentUploadResult } from './FluentWrappers';
import { UploadResponse, DeleteResponse, FileDetails } from '../types';
import { NullDropClient } from './NullDropClient';
import { getFileTypeFromExtension, Logger } from '../utils/developer-friendly';

export class DeveloperHelpers {
  private logger: Logger;

  constructor(private client: NullDropClient, debug = false) {
    this.logger = new Logger(debug);
  }

  /**
   * Upload from URL - download and upload a file from a URL
   * @param url - URL to download from
   * @param filename - Optional custom filename
   * @returns Promise with fluent upload result
   */
  async uploadFromUrl(url: string, filename?: string): Promise<FluentUploadResult> {
    this.logger.info(`Downloading file from URL: ${url}`);

    try {
      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`Failed to download from URL: ${response.statusText}`);
      }

      const blob = await response.blob();
      
      // Determine filename
      let finalFilename = filename;
      if (!finalFilename) {
        // Try to get from URL path
        const urlPath = new URL(url).pathname;
        finalFilename = urlPath.split('/').pop() || 'downloaded-file';
        
        // Add extension if missing
        if (!finalFilename.includes('.') && blob.type) {
          const ext = blob.type.split('/')[1];
          if (ext) finalFilename += `.${ext}`;
        }
      }

      // Create File object
      const file = new File([blob], finalFilename, { 
        type: blob.type || getFileTypeFromExtension(finalFilename) 
      });

      this.logger.info(`File downloaded: ${finalFilename} (${file.size} bytes)`);

      const result = await this.client.upload(file);
      return new FluentUploadResult(this.client, result);
    } catch (error) {
      this.logger.error('Failed to upload from URL:', error);
      throw error;
    }
  }

  /**
   * Upload from Blob with automatic filename generation
   * @param blob - Blob to upload
   * @param filename - Custom filename (auto-generated if not provided)
   * @returns Promise with fluent upload result
   */
  async uploadFromBlob(blob: Blob, filename?: string): Promise<FluentUploadResult> {
    let finalFilename = filename;
    
    if (!finalFilename) {
      // Generate filename based on type and timestamp
      const timestamp = Date.now();
      const extension = blob.type ? blob.type.split('/')[1] : 'bin';
      finalFilename = `file-${timestamp}.${extension}`;
    }

    const file = new File([blob], finalFilename, { type: blob.type });
    const result = await this.client.upload(file);
    return new FluentUploadResult(this.client, result);
  }

  /**
   * Upload from base64 string
   * @param base64 - Base64 encoded string (with or without data URL prefix)
   * @param filename - Filename for the upload
   * @returns Promise with fluent upload result
   */
  async uploadFromBase64(base64: string, filename: string): Promise<FluentUploadResult> {
    let cleanBase64 = base64;
    let mimeType = 'application/octet-stream';

    // Handle data URL format
    if (base64.startsWith('data:')) {
      const parts = base64.split(',');
      if (parts.length !== 2 || !parts[0] || !parts[1]) {
        throw new Error('Invalid data URL format');
      }
      
      const [header, data] = parts;
      cleanBase64 = data;
      const mimeMatch = header.match(/data:([^;]+)/);
      if (mimeMatch && mimeMatch[1]) {
        mimeType = mimeMatch[1];
      }
    }

    try {
      // Convert base64 to blob
      const binaryString = atob(cleanBase64);
      const bytes = new Uint8Array(binaryString.length);
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }

      const blob = new Blob([bytes], { type: mimeType });
      return this.uploadFromBlob(blob, filename);
    } catch (error) {
      throw new Error(`Invalid base64 data: ${(error as Error).message}`);
    }
  }

  /**
   * Quick share - upload and return share URL in one step
   * @param file - File to upload
   * @returns Promise with share URL
   */
  async quickShare(file: File): Promise<string> {
    this.logger.info(`Quick sharing file: ${file.name}`);
    const result = await this.client.upload(file);
    return result.shareUrl;
  }

  /**
   * Bulk delete multiple files
   * @param fileIds - Array of file IDs to delete
   * @param continueOnError - Whether to continue deleting if one fails
   * @returns Promise with results array
   */
  async bulkDelete(
    fileIds: string[], 
    continueOnError = true
  ): Promise<Array<{ id: string; success: boolean; error?: Error }>> {
    this.logger.info(`Bulk deleting ${fileIds.length} files`);
    
    const results: Array<{ id: string; success: boolean; error?: Error }> = [];

    for (const fileId of fileIds) {
      try {
        await this.client.deleteFile(fileId);
        results.push({ id: fileId, success: true });
        this.logger.debug(`Deleted file: ${fileId}`);
      } catch (error) {
        const errorObj = error as Error;
        results.push({ id: fileId, success: false, error: errorObj });
        this.logger.error(`Failed to delete file ${fileId}:`, errorObj.message);
        
        if (!continueOnError) {
          throw error;
        }
      }
    }

    this.logger.info(`Bulk delete completed: ${results.filter(r => r.success).length}/${fileIds.length} successful`);
    return results;
  }

  /**
   * Bulk check existence of multiple files
   * @param fileIds - Array of file IDs to check
   * @returns Promise with existence status for each file
   */
  async bulkExists(fileIds: string[]): Promise<Array<{ id: string; exists: boolean }>> {
    this.logger.info(`Checking existence of ${fileIds.length} files`);
    
    const results = await Promise.all(
      fileIds.map(async (id) => {
        try {
          const exists = await this.client.fileExists(id);
          return { id, exists };
        } catch {
          return { id, exists: false };
        }
      })
    );

    return results;
  }

  /**
   * Smart upload with automatic retries and fallbacks
   * @param file - File to upload
   * @param options - Upload options
   * @returns Promise with fluent upload result
   */
  async smartUpload(
    file: File, 
    options: {
      maxRetries?: number;
      retryDelay?: number;
      onProgress?: (attempt: number, maxAttempts: number) => void;
    } = {}
  ): Promise<FluentUploadResult> {
    const { maxRetries = 3, retryDelay = 1000, onProgress } = options;
    
    let lastError: Error | undefined;

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        if (onProgress) {
          onProgress(attempt, maxRetries);
        }

        this.logger.info(`Upload attempt ${attempt}/${maxRetries} for ${file.name}`);
        
        const result = await this.client.upload(file);
        this.logger.info(`Upload successful on attempt ${attempt}`);
        
        return new FluentUploadResult(this.client, result);
      } catch (error) {
        lastError = error as Error;
        this.logger.warn(`Upload attempt ${attempt} failed:`, lastError.message);
        
        if (attempt < maxRetries) {
          this.logger.info(`Retrying in ${retryDelay}ms...`);
          await new Promise(resolve => setTimeout(resolve, retryDelay));
        }
      }
    }

    this.logger.error(`All ${maxRetries} upload attempts failed`);
    throw lastError || new Error('Upload failed after all retries');
  }

  /**
   * Download file content as various formats
   * @param fileId - File ID to download
   * @returns Download utilities
   */
  downloadAs(fileId: string) {
    return {
      /**
       * Download as ArrayBuffer
       */
      arrayBuffer: async (): Promise<ArrayBuffer> => {
        const details = await this.client.getFile(fileId);
        const response = await fetch(details.downloadUrl, {
          headers: { 'Authorization': `Bearer ${(this.client as any).httpClient.defaultHeaders.Authorization}` }
        });
        return response.arrayBuffer();
      },

      /**
       * Download as Blob
       */
      blob: async (): Promise<Blob> => {
        const details = await this.client.getFile(fileId);
        const response = await fetch(details.downloadUrl, {
          headers: { 'Authorization': `Bearer ${(this.client as any).httpClient.defaultHeaders.Authorization}` }
        });
        return response.blob();
      },

      /**
       * Download as text
       */
      text: async (): Promise<string> => {
        const details = await this.client.getFile(fileId);
        const response = await fetch(details.downloadUrl, {
          headers: { 'Authorization': `Bearer ${(this.client as any).httpClient.defaultHeaders.Authorization}` }
        });
        return response.text();
      },

      /**
       * Download as base64
       */
      base64: async (): Promise<string> => {
        const blob = await this.downloadAs(fileId).blob();
        return new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const result = reader.result as string;
            if (!result) {
              reject(new Error('Failed to read file as base64'));
              return;
            }
            const base64Data = result.split(',')[1];
            if (!base64Data) {
              reject(new Error('Invalid base64 data'));
              return;
            }
            resolve(base64Data);
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
      }
    };
  }

  /**
   * Get file statistics
   * @returns Promise with file statistics
   */
  async getStats(): Promise<{
    totalFiles: number;
    totalSize: number;
    averageSize: number;
    fileTypes: Record<string, number>;
    oldestFile?: FileDetails;
    newestFile?: FileDetails;
    largestFile?: FileDetails;
    smallestFile?: FileDetails;
  }> {
    this.logger.info('Calculating file statistics...');
    
    const allFiles: FileDetails[] = [];
    let page = 1;
    const limit = 100;

    // Get all files
    while (true) {
      const batch = await this.client.listFiles({ page, limit });
      allFiles.push(...batch.files);

      if (!batch.pagination?.hasNext) {
        break;
      }
      page++;
    }

    if (allFiles.length === 0) {
      return {
        totalFiles: 0,
        totalSize: 0,
        averageSize: 0,
        fileTypes: {}
      };
    }

    // Calculate statistics
    const totalSize = allFiles.reduce((sum, file) => sum + file.size, 0);
    const fileTypes: Record<string, number> = {};
    
    let oldestFile = allFiles[0];
    let newestFile = allFiles[0];
    let largestFile = allFiles[0];
    let smallestFile = allFiles[0];

    for (const file of allFiles) {
      // File types
      const extension = file.filename.split('.').pop()?.toLowerCase() || 'unknown';
      fileTypes[extension] = (fileTypes[extension] || 0) + 1;

      // Oldest/newest
      if (oldestFile && new Date(file.uploadedAt) < new Date(oldestFile.uploadedAt)) {
        oldestFile = file;
      }
      if (newestFile && new Date(file.uploadedAt) > new Date(newestFile.uploadedAt)) {
        newestFile = file;
      }

      // Largest/smallest
      if (largestFile && file.size > largestFile.size) {
        largestFile = file;
      }
      if (smallestFile && file.size < smallestFile.size) {
        smallestFile = file;
      }
    }

    const stats = {
      totalFiles: allFiles.length,
      totalSize,
      averageSize: Math.round(totalSize / allFiles.length),
      fileTypes,
      ...(oldestFile && { oldestFile }),
      ...(newestFile && { newestFile }),
      ...(largestFile && { largestFile }),
      ...(smallestFile && { smallestFile })
    };

    this.logger.info('Statistics calculated:', stats);
    return stats;
  }

  /**
   * Search files by name or pattern
   * @param query - Search query (supports basic wildcards)
   * @returns Promise with matching files
   */
  async searchFiles(query: string): Promise<FileDetails[]> {
    this.logger.info(`Searching files with query: "${query}"`);
    
    const allFiles: FileDetails[] = [];
    let page = 1;
    const limit = 100;

    // Get all files
    while (true) {
      const batch = await this.client.listFiles({ page, limit });
      allFiles.push(...batch.files);

      if (!batch.pagination?.hasNext) {
        break;
      }
      page++;
    }

    // Create regex from query (support * wildcard)
    const regexPattern = query
      .toLowerCase()
      .replace(/[.*+?^${}()|[\]\\]/g, '\\$&') // Escape special chars
      .replace(/\\\*/g, '.*'); // Convert * to .*
    
    const regex = new RegExp(regexPattern, 'i');

    const matches = allFiles.filter(file => 
      regex.test(file.filename) || 
      (file.originalName && regex.test(file.originalName))
    );

    this.logger.info(`Found ${matches.length} files matching "${query}"`);
    return matches;
  }
}