import { api } from '@/lib/api-client';
import type { PresignedUpload, PropertyMedia } from '@/types';

export const ACCEPTED_IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/avif', 'image/gif'];

/**
 * Mídia de um imóvel. O tenant é resolvido pela sessão (TenantGuard); mutações
 * exigem property.edit no servidor. O upload real é direto no R2 via presigned
 * URL — no modo mock (sem credenciais) a API devolve `mock: true` e a galeria
 * pula o PUT, registrando apenas a URL de placeholder.
 */
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024; // espelha o limite da API

export const mediaApi = {
  createUploadUrl: (
    propertyId: string,
    input: { filename: string; contentType: string; size: number },
  ) => api.post<PresignedUpload>(`/properties/${propertyId}/media/upload-url`, input),

  add: (propertyId: string, input: { url: string; alt?: string }) =>
    api.post<PropertyMedia>(`/properties/${propertyId}/media`, input),

  reorder: (propertyId: string, ids: string[]) =>
    api.patch<PropertyMedia[]>(`/properties/${propertyId}/media/reorder`, { ids }),

  remove: (propertyId: string, mediaId: string) =>
    api.del<void>(`/properties/${propertyId}/media/${mediaId}`),
};

/**
 * Faz o PUT do arquivo na presigned URL do R2. Fora do api-client de propósito:
 * é uma chamada cross-origin ao R2, sem cookie de sessão e sem corpo JSON.
 */
export async function uploadToPresignedUrl(uploadUrl: string, file: File): Promise<void> {
  const res = await fetch(uploadUrl, {
    method: 'PUT',
    headers: { 'Content-Type': file.type },
    body: file,
  });
  if (!res.ok) {
    throw new Error(`Falha no upload do arquivo (HTTP ${res.status})`);
  }
}

/**
 * Orquestra o upload completo de um arquivo: pede a URL, sobe (se não-mock) e
 * registra a mídia no imóvel. Retorna a mídia criada.
 */
export async function uploadPropertyImage(propertyId: string, file: File): Promise<PropertyMedia> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Arquivo excede o limite de 10 MB');
  }
  const presigned = await mediaApi.createUploadUrl(propertyId, {
    filename: file.name,
    contentType: file.type,
    size: file.size,
  });
  if (!presigned.mock && presigned.uploadUrl) {
    await uploadToPresignedUrl(presigned.uploadUrl, file);
  }
  return mediaApi.add(propertyId, { url: presigned.publicUrl, alt: file.name });
}
