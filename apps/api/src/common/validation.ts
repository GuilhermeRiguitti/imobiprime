import { ValidationPipe } from '@nestjs/common';

/**
 * Configuração única do ValidationPipe.
 *
 * Compartilhada entre o bootstrap da API (`main.ts`) e o e2e — antes a config
 * vivia só no `main.ts`, e como o e2e monta o app por conta própria ele rodava
 * SEM validação nenhuma: `@Query() filters` chegava cru, os defaults de
 * paginação não eram aplicados e o service fazia `skip: NaN`.
 *
 * `transform` é o que faz o `@Type(() => Number)` converter query string em
 * número. `whitelist` descarta campos não declarados — equivalente ao strip
 * padrão do Zod. `forbidNonWhitelisted` fica DESLIGADO de propósito: ligá-lo
 * passaria a rejeitar com 400 requisições hoje aceitas com o campo extra
 * ignorado, o que seria mudança de comportamento para os clientes existentes.
 */
export function buildValidationPipe(): ValidationPipe {
  return new ValidationPipe({
    transform: true,
    whitelist: true,
    forbidNonWhitelisted: false,
    transformOptions: { enableImplicitConversion: false },
  });
}
