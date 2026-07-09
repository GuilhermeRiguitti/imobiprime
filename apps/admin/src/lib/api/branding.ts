import { api } from '@/lib/api-client';
import { MAX_UPLOAD_BYTES, uploadToPresignedUrl } from '@/lib/api/media';
import type { Branding, PresignedUpload, UpdateBrandingInput } from '@/types';

/**
 * Branding do tenant ATIVO. O tenant não vai no payload nem na URL —
 * a API o resolve pelo `activeTenantId` da sessão (cookie) e valida o
 * membership. GET: qualquer membro. PATCH: ADMIN ou MARKETING (RolesGuard).
 */
export const brandingApi = {
  get: () => api.get<Branding>('/branding'),
  update: (input: UpdateBrandingInput) => api.patch<Branding>('/branding', input),
  createUploadUrl: (input: { filename: string; contentType: string; size: number }) =>
    api.post<PresignedUpload>('/branding/upload-url', input),
};

/**
 * Upload de um asset da marca (logo/favicon/OG/banner): presign → PUT no R2 →
 * retorna a URL pública para gravar no campo. No modo mock a API devolve um
 * placeholder e o PUT é pulado.
 */
export async function uploadBrandingImage(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('Arquivo excede o limite de 10 MB');
  }
  const presigned = await brandingApi.createUploadUrl({
    filename: file.name,
    contentType: file.type,
    size: file.size,
  });
  if (!presigned.mock && presigned.uploadUrl) {
    await uploadToPresignedUrl(presigned.uploadUrl, file);
  }
  return presigned.publicUrl;
}
