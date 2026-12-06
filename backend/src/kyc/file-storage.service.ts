import { BadRequestException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import * as path from 'node:path';
import { randomUUID } from 'node:crypto';

export function fileType(key: string): string {
  return { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png',
    '.webp': 'image/webp', '.pdf': 'application/pdf' }[path.extname(key).toLowerCase()] ?? 'application/octet-stream';
}

function detectExtension(buffer: Buffer): string {
  if (buffer.subarray(0, 3).equals(Buffer.from([255, 216, 255]))) return '.jpg';
  if (buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) return '.png';
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return '.webp';
  if (buffer.toString('ascii', 0, 5) === '%PDF-') return '.pdf';
  throw new BadRequestException('The uploaded content does not match a supported document or image format.');
}

@Injectable()
export class FileStorageService {
  private readonly uploadRoot: string;
  private readonly bucket = process.env.S3_BUCKET;
  private readonly s3?: S3Client;
  private readonly usesSupabaseStorage: boolean = false;

  constructor(config: ConfigService) {
    this.uploadRoot = config.get<string>('storage.uploadRoot') ?? path.join(process.cwd(), 'uploads');
    if (this.bucket) {
      const region = process.env.S3_REGION;
      const endpoint = process.env.S3_ENDPOINT;
      if (!region || (endpoint && !endpoint.startsWith('https://'))) {
        throw new Error('Set S3_REGION and use an HTTPS endpoint for private object storage.');
      }
      const endpointUrl = endpoint ? new URL(endpoint) : undefined;
      this.usesSupabaseStorage = Boolean(endpointUrl && /\.supabase\.co$/i.test(endpointUrl.hostname) &&
        endpointUrl.pathname.replace(/\/$/, '') === '/storage/v1/s3');
      this.s3 = new S3Client({ region, endpoint, forcePathStyle: process.env.S3_FORCE_PATH_STYLE === 'true' });
    } else if (process.env.NODE_ENV === 'production') {
      throw new Error('Set S3_BUCKET to a private bucket before starting production.');
    }
  }

  async saveKycFile(owner: string, kind: string, buffer: Buffer, _originalName: string): Promise<{ storagePath: string; filename: string }> {
    const ext = detectExtension(buffer);
    if (kind === 'image' && ext === '.pdf') throw new BadRequestException('Upload an image file.');
    const filename = `${randomUUID()}${ext}`;
    const storagePath = `kyc/${owner}/${filename}`;
    if (this.s3) {
      await this.s3.send(new PutObjectCommand({ Bucket: this.bucket, Key: storagePath,
        Body: buffer, ContentType: fileType(filename),
        ...(this.usesSupabaseStorage ? {} : { ServerSideEncryption: 'AES256' }) }));
    } else {
      const full = this.localPath(storagePath);
      await mkdir(path.dirname(full), { recursive: true, mode: 0o700 });
      await writeFile(full, buffer, { mode: 0o600, flag: 'wx' });
    }
    return { storagePath, filename };
  }

  async readKycFile(storagePath: string): Promise<Buffer> {
    const key = this.normalizeKey(storagePath);
    if (!this.s3) return readFile(this.localPath(key));
    const { Body } = await this.s3.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!Body) throw new Error('Stored file data is unavailable.');
    return Buffer.from(await Body.transformToByteArray());
  }

  async deleteKycFile(storagePath: string): Promise<void> {
    const key = this.normalizeKey(storagePath);
    if (this.s3) await this.s3.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    else await rm(this.localPath(key), { force: true });
  }

  private normalizeKey(storagePath: string): string {
    const key = storagePath.replace(/\\/g, '/');
    if (!/^kyc\/[a-zA-Z0-9-]+\/[a-zA-Z0-9.-]+$/.test(key) || key.endsWith('/..') || key.endsWith('/.')) {
      throw new Error('Invalid stored file key.');
    }
    return key;
  }

  private localPath(key: string): string {
    return path.join(this.uploadRoot, this.normalizeKey(key));
  }
}
