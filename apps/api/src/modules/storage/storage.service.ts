import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { randomUUID } from 'crypto';
import { S3Client, PutObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';

export interface PresignedUpload {
  /** URL para PUT direto do arquivo (vazia no driver mock). */
  uploadUrl: string;
  /** URL pública final do objeto, persistida em PropertyMedia.url. */
  publicUrl: string;
  /** Chave do objeto no bucket. */
  key: string;
  /** true quando rodando sem credenciais R2 (placeholder, não há upload real). */
  mock: boolean;
}

/**
 * Abstrai o storage de mídia. Com credenciais R2 completas usa o Cloudflare R2
 * (S3-compatível) via presigned URL (o browser faz PUT direto, sem proxy pela
 * API). Sem credenciais, opera em modo MOCK: devolve URLs de placeholder para
 * permitir desenvolvimento/seed antes de o bucket existir.
 */
@Injectable()
export class StorageService {
  private readonly logger = new Logger(StorageService.name);
  private readonly client: S3Client | null;
  private readonly bucket: string;
  private readonly publicUrl: string;

  constructor(private readonly config: ConfigService) {
    const accountId = config.get<string>('storage.r2.accountId', '');
    const accessKeyId = config.get<string>('storage.r2.accessKeyId', '');
    const secretAccessKey = config.get<string>('storage.r2.secretAccessKey', '');
    this.bucket = config.get<string>('storage.r2.bucket', '');
    this.publicUrl = config.get<string>('storage.r2.publicUrl', '');

    const configured =
      !!accountId && !!accessKeyId && !!secretAccessKey && !!this.bucket && !!this.publicUrl;

    if (configured) {
      this.client = new S3Client({
        region: 'auto',
        endpoint: `https://${accountId}.r2.cloudflarestorage.com`,
        credentials: { accessKeyId, secretAccessKey },
      });
      this.logger.log(`Storage R2 ativo (bucket "${this.bucket}")`);
    } else {
      this.client = null;
      this.logger.warn(
        'Credenciais R2 incompletas — storage em modo MOCK (URLs de placeholder).',
      );
    }
  }

  get isMock(): boolean {
    return this.client === null;
  }

  /** Monta uma chave determinística e isolada por tenant/imóvel. */
  buildKey(tenantId: string, propertyId: string, filename: string): string {
    return this.buildTenantKey(tenantId, `properties/${propertyId}`, filename);
  }

  /** Chave isolada por tenant para qualquer pasta (branding, banners etc.). */
  buildTenantKey(tenantId: string, folder: string, filename: string): string {
    const safe = filename
      .toLowerCase()
      .replace(/[^a-z0-9.]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(-80);
    return `tenants/${tenantId}/${folder}/${randomUUID()}-${safe || 'file'}`;
  }

  async createPresignedUpload(
    key: string,
    contentType: string,
    size?: number,
  ): Promise<PresignedUpload> {
    if (!this.client) {
      // Mock: placeholder determinístico (a imagem real não é armazenada).
      return {
        uploadUrl: '',
        publicUrl: `https://picsum.photos/seed/${encodeURIComponent(key)}/1024/768`,
        key,
        mock: true,
      };
    }

    const command = new PutObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ContentType: contentType,
      // Assinar o Content-Length impede o cliente de subir um arquivo maior
      // do que o declarado/validado no contrato (limite de 10 MB).
      ContentLength: size,
    });
    const uploadUrl = await getSignedUrl(this.client, command, { expiresIn: 600 });

    return { uploadUrl, publicUrl: `${this.publicUrl}/${key}`, key, mock: false };
  }

  /** Remove o objeto do bucket. No-op se for mock ou se a URL não for do bucket. */
  async deleteByUrl(url: string): Promise<void> {
    if (!this.client || !this.publicUrl || !url.startsWith(`${this.publicUrl}/`)) return;
    const key = url.slice(this.publicUrl.length + 1);
    try {
      await this.client.send(new DeleteObjectCommand({ Bucket: this.bucket, Key: key }));
    } catch (err) {
      this.logger.warn(`Falha ao remover objeto do R2 (${key}): ${(err as Error).message}`);
    }
  }
}
