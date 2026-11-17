import 'reflect-metadata';
import { ValidationPipe, type ArgumentMetadata } from '@nestjs/common';
import {
  CompleteOnboardingInput,
  UpdatePropertyInput,
  CreateLeadInput,
  CreatePropertyInput,
  CreateUploadUrlInput,
  InviteMemberInput,
  PaginationQuery,
  PublicPropertyFiltersQuery,
  ReorderMediaInput,
  UpdateBrandingInput,
} from './index';

/**
 * Regressão dos contratos (ADR-022).
 *
 * Quando os DTOs saíram de Zod para class-validator, cada regra teve de ser
 * traduzida à mão. Estes casos fixam o comportamento resultante — em especial
 * os aninhados: sem o `@Type()` junto do `@ValidateNested()`, o objeto passaria
 * sem validação NENHUMA e nada acusaria. Os testes de `banners`, `socialLinks`
 * e `address` existem para pegar exatamente esse buraco.
 */

// Mesma configuração do pipe global em main.ts.
const pipe = new ValidationPipe({
  transform: true,
  whitelist: true,
  forbidNonWhitelisted: false,
  transformOptions: { enableImplicitConversion: false },
});

const meta = (metatype: unknown): ArgumentMetadata =>
  ({ type: 'body', metatype }) as ArgumentMetadata;

const accept = (cls: unknown, value: unknown) => pipe.transform(value, meta(cls));
const reject = (cls: unknown, value: unknown) => expect(accept(cls, value)).rejects.toThrow();

describe('contratos', () => {
  describe('slug do onboarding', () => {
    const base = { token: 't', name: 'João', password: 'senha1234', tenantName: 'Imob' };

    it('aceita slug válido', async () => {
      await expect(
        accept(CompleteOnboardingInput, { ...base, slug: 'imob-joao' }),
      ).resolves.toBeDefined();
    });

    it.each([
      ['curto demais', 'ab'],
      ['com maiúscula', 'Imob'],
      ['hífen no início', '-imob'],
      ['hífen no fim', 'imob-'],
      ['reservado pela plataforma', 'admin'],
    ])('recusa slug %s', async (_label, slug) => {
      await reject(CompleteOnboardingInput, { ...base, slug });
    });

    it('recusa senha curta e cor inválida', async () => {
      await reject(CompleteOnboardingInput, { ...base, slug: 'ok-slug', password: '123' });
      await reject(CompleteOnboardingInput, { ...base, slug: 'ok-slug', primaryColor: 'azul' });
    });
  });

  describe('branding', () => {
    it('aceita hex e fonte da allowlist', async () => {
      await expect(
        accept(UpdateBrandingInput, { primaryColor: '#2563eb', fontFamily: 'Playfair Display' }),
      ).resolves.toBeDefined();
    });

    it('recusa hex malformado', () => reject(UpdateBrandingInput, { primaryColor: '#zzz' }));

    // O motivo da allowlist de fonte: o valor é interpolado no CSS do tenant.
    it('bloqueia injeção de CSS via fontFamily', () =>
      reject(UpdateBrandingInput, { fontFamily: 'Inter;} body{display:none}' }));

    it('aceita null onde o campo é nulável', async () => {
      await expect(accept(UpdateBrandingInput, { headerColor: null })).resolves.toBeDefined();
    });

    it('valida dentro do array de banners', () =>
      reject(UpdateBrandingInput, { banners: [{ alt: 'sem imagem' }] }));

    it('valida dentro de socialLinks', () =>
      reject(UpdateBrandingInput, { socialLinks: { instagram: 'nao-e-url' } }));

    it('recusa template fora do formato', () =>
      reject(UpdateBrandingInput, { template: 'Classic!' }));

    it('aceita textos e contato da vitrine', async () => {
      await expect(
        accept(UpdateBrandingInput, {
          content: { heroTitle: 'Imóveis no Centro', aboutText: 'Desde 1998.' },
          contactInfo: { creci: 'CRECI 1234-J', email: 'contato@imob.com.br' },
        }),
      ).resolves.toBeDefined();
    });

    it('recusa texto acima do limite', () =>
      reject(UpdateBrandingInput, { content: { heroTitle: 'x'.repeat(91) } }));

    it('valida o e-mail de contato', () =>
      reject(UpdateBrandingInput, { contactInfo: { email: 'nao-e-email' } }));
  });

  describe('imóvel', () => {
    const prop = { title: 'Casa', type: 'HOUSE', purpose: 'SALE' };

    it('aceita o mínimo', async () => {
      await expect(accept(CreatePropertyInput, prop)).resolves.toBeDefined();
    });

    it('recusa enum desconhecido', () => reject(CreatePropertyInput, { ...prop, type: 'CASTELO' }));

    it('valida o endereço aninhado', async () => {
      await reject(CreatePropertyInput, { ...prop, address: { city: 'Muriaé', state: 'MGX' } });
      await reject(CreatePropertyInput, { ...prop, address: { state: 'MG' } });
      await expect(
        accept(CreatePropertyInput, { ...prop, address: { city: 'Muriaé', state: 'MG' } }),
      ).resolves.toBeDefined();
    });
  });

  describe('lead, upload e mídia', () => {
    it('exige consentimento', () => reject(CreateLeadInput, { name: 'Ana' }));

    it('aceita lead com consentimento', async () => {
      await expect(accept(CreateLeadInput, { name: 'Ana', consent: true })).resolves.toBeDefined();
    });

    it('recusa utm que não seja objeto de strings', () =>
      reject(CreateLeadInput, { name: 'Ana', consent: true, utm: { a: 1 } }));

    it('respeita o teto de 10 MB e os tipos de imagem', async () => {
      await reject(CreateUploadUrlInput, {
        filename: 'a.jpg',
        contentType: 'image/jpeg',
        size: 11 * 1024 * 1024,
      });
      await reject(CreateUploadUrlInput, {
        filename: 'a.pdf',
        contentType: 'application/pdf',
        size: 100,
      });
    });

    it('exige ao menos um id na reordenação', () => reject(ReorderMediaInput, { ids: [] }));

    it('recusa cargo inexistente', () =>
      reject(InviteMemberInput, { email: 'a@b.com', role: 'CHEFE' }));
  });

  // O PartialType do @nestjs/swagger aplica @IsOptional() nos campos herdados
  // por padrão — e @IsOptional() ignora null também. Sem
  // `skipNullProperties: false`, um { title: null } passaria a validação e
  // estouraria no Prisma (500) em vez de virar 400.
  describe('PartialType não pode afrouxar null nos campos herdados', () => {
    it.each([['title'], ['type'], ['purpose'], ['price'], ['address']])(
      'recusa %s explicitamente null',
      async (campo) => {
        await reject(UpdatePropertyInput, { [campo]: null });
      },
    );

    it('continua aceitando patch vazio e parcial', async () => {
      await expect(accept(UpdatePropertyInput, {})).resolves.toBeDefined();
      await expect(accept(UpdatePropertyInput, { title: 'Casa nova' })).resolves.toBeDefined();
      await expect(accept(UpdatePropertyInput, { status: 'SOLD' })).resolves.toBeDefined();
    });

    it('mantém a validação aninhada através da herança', () =>
      reject(UpdatePropertyInput, { address: { city: 'X', state: 'ZZZ' } }));
  });

  describe('busca pública', () => {
    // O controller antigo fazia .slice(); devolver 400 para quem colou um
    // texto longo na caixa de busca seria pior UX do que truncar.
    it('trunca a busca livre em vez de rejeitar', async () => {
      const out = (await accept(PublicPropertyFiltersQuery, {
        host: 'demo',
        q: 'a'.repeat(300),
        city: 'b'.repeat(200),
      })) as PublicPropertyFiltersQuery;
      expect(out.q).toHaveLength(120);
      expect(out.city).toHaveLength(80);
    });

    it('impõe o teto de limit que a documentação anuncia', () =>
      reject(PublicPropertyFiltersQuery, { host: 'demo', limit: '9999' }));

    it('exige host', () => reject(PublicPropertyFiltersQuery, {}));
  });

  describe('coerção de query string', () => {
    it('aplica os defaults de paginação', async () => {
      const out = (await accept(PaginationQuery, {})) as PaginationQuery;
      expect(out).toEqual({ page: 1, limit: 20 });
    });

    it('converte texto em número', async () => {
      const out = (await accept(PaginationQuery, { page: '3' })) as PaginationQuery;
      expect(out.page).toBe(3);
      expect(typeof out.page).toBe('number');
    });

    it('respeita o teto do limit', () => reject(PaginationQuery, { limit: '500' }));

    it('converte os filtros públicos', async () => {
      const out = (await accept(PublicPropertyFiltersQuery, {
        host: 'demo',
        minBedrooms: '2',
        maxPrice: '500000',
      })) as PublicPropertyFiltersQuery;
      expect(out.minBedrooms).toBe(2);
      expect(out.maxPrice).toBe(500000);
    });
  });

  // Zod fazia `.strip()` por padrão; o equivalente é whitelist SEM
  // forbidNonWhitelisted. Ligar o forbid passaria a devolver 400 onde hoje a
  // requisição é aceita — mudança de comportamento para os clientes atuais.
  it('descarta campo desconhecido em vez de rejeitar a requisição', async () => {
    const out = (await accept(CreateLeadInput, {
      name: 'Ana',
      consent: true,
      campoDesconhecido: 'x',
    })) as Record<string, unknown>;
    expect(out.campoDesconhecido).toBeUndefined();
    expect(out.name).toBe('Ana');
  });
});
