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

  constructor(private client: NullDropClient, result: UploadResponse) {
    this.id = result.id;
    this.filename = result.filename;
    this.size = result.size;
    this.mimeType = result.mimeType;
    this.downloadUrl = result.downloadUrl;
    this.shareUrl = result.shareUrl;
    this.uploadedAt = result.uploadedAt;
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

  toJSON(): UploadResponse {
    return {
      id: this.id,
      filename: this.filename,
      size: this.size,
      mimeType: this.mimeType,
      downloadUrl: this.downloadUrl,
      shareUrl: this.shareUrl,
      uploadedAt: this.uploadedAt
    };
  }
}