import type { Prisma } from '@prisma/client';

/**
 * Converte um DTO (instância de classe do class-validator) no tipo que o Prisma
 * aceita em colunas `Json`.
 *
 * Classes não têm index signature, então o TS recusa o cast direto para
 * `InputJsonValue` — antes do ADR-022 os DTOs eram tipos inferidos do Zod e o
 * cast passava. Em runtime não há conversão: o `ValidationPipe` já garantiu que
 * o valor é JSON puro (strings, números, booleanos, arrays e objetos simples).
 */
export function toJson(value: unknown): Prisma.InputJsonValue {
  return value as Prisma.InputJsonValue;
}
