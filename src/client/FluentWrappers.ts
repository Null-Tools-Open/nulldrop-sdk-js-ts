// Fluent API wrappers for enhanced developer experience

import { UploadResponse, FileDetails, DeleteResponse } from '../types';
import { NullDropClient } from './NullDropClient';

export class FluentUploadResult implements UploadResponse {
  readonly id: string;
  readonly filename: string;
  readonly size: number;
  readonly mimeType: string;
  readonly downloadUrl: string;
  readonly shareUrl: string;
  readonly uploadedAt: string;
  // v2 API fields
  readonly isPublic?: boolean;
  readonly _perf?: number;

  constructor(private client: NullDropClient, result: UploadResponse) {
    this.id = result.id;
    this.filename = result.filename;
    this.size = result.size;
    this.mimeType = result.mimeType;
    this.downloadUrl = result.downloadUrl;
    this.shareUrl = result.shareUrl;
    this.uploadedAt = result.uploadedAt;
    // v2 API fields
    if (result.isPublic !== undefined) {
      this.isPublic = result.isPublic;
    }
    if (result._perf !== undefined) {
      this._perf = result._perf;
    }
  }

  async getDetails(): Promise<FileDetails> {
    return this.client.getFile(this.id);
  }

  async delete(): Promise<DeleteResponse> {
    return this.client.deleteFile(this.id);
  }

  async exists(): Promise<boolean> {
    return this.client.fileExists(this.id);
  }

  quickShare(): string {
    return this.shareUrl;
  }

  getFormattedSize(): string {
    const units = ['B', 'KB', 'MB', 'GB'];
    let size = this.size;
    let unitIndex = 0;

    while (size >= 1024 && unitIndex < units.length - 1) {
      size /= 1024;
      unitIndex++;
    }

    return `${size.toFixed(1)} ${units[unitIndex]}`;
  }

  isImage(): boolean {
    return this.mimeType.startsWith('image/');
  }

  isDocument(): boolean {
    const docTypes = ['application/pdf', 'text/', 'application/msword'];
    return docTypes.some(type => this.mimeType.startsWith(type));
  }

  getTimeSinceUpload(): string {
    const now = new Date();
    const uploaded = new Date(this.uploadedAt);
    const diffMs = now.getTime() - uploaded.getTime();
    
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMinutes < 1) return 'just now';
    if (diffMinutes < 60) return `${diffMinutes} minute${diffMinutes > 1 ? 's' : ''} ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? 's' : ''} ago`;
    return `${diffDays} day${diffDays > 1 ? 's' : ''} ago`;
  }

  /**
   * Check if file is public (v2 API)
   * @returns True if file is public, false if private, undefined if not available (v1 API)
   */
  isFilePublic(): boolean | undefined {
    return this.isPublic;
  }

  /**
   * Get performance information (v2 API)
   * @returns Request duration in milliseconds, undefined if not available (v1 API)
   */
  getPerformanceMs(): number | undefined {
    return this._perf;
  }

  /**
   * Get formatted performance information (v2 API)
   * @returns Formatted performance string or 'N/A' if not available
   */
  getFormattedPerformance(): string {
    return this._perf !== undefined ? `${this._perf}ms` : 'N/A';
  }

  /**
   * Check if this result includes v2 API features
   * @returns True if v2 features are available
   */
  hasV2Features(): boolean {
    return this.isPublic !== undefined || this._perf !== undefined;
  }

  toJSON(): UploadResponse {
    const result: UploadResponse = {
      id: this.id,
      filename: this.filename,
      size: this.size,
      mimeType: this.mimeType,
      downloadUrl: this.downloadUrl,
      shareUrl: this.shareUrl,
      uploadedAt: this.uploadedAt
    };

    // Include v2 fields if available
    if (this.isPublic !== undefined) {
      result.isPublic = this.isPublic;
    }
    if (this._perf !== undefined) {
      result._perf = this._perf;
    }

    return result;
  }
}