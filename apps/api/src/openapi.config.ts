import { DocumentBuilder } from '@nestjs/swagger';

/**
 * Configuração única do documento OpenAPI.
 *
 * Compartilhada entre o Swagger servido pela API (`main.ts`, em `/docs`) e o
 * gerador offline (`scripts/generate-openapi.ts`, usado no CI). Se cada um
 * montasse o seu, os dois documentos poderiam divergir e o check de drift
 * passaria a comparar coisas diferentes.
 */
export function buildOpenApiConfig() {
  return new DocumentBuilder()
    .setTitle('ImobiMaster API')
    .setDescription('API do SaaS ImobiMaster para imobiliárias')
    .setVersion('1.0')
    .addCookieAuth('imobimaster_session')
    .addApiKey({ type: 'apiKey', in: 'header', name: 'x-tenant-id' }, 'x-tenant-id')
    .build();
}
