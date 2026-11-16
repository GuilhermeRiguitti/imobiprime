import { VercelDomainsService } from './vercel-domains.service';

function makeConfig(values: Record<string, string>) {
  return { get: (key: string, def?: unknown) => values[key] ?? def };
}

const configured = makeConfig({
  'vercel.apiToken': 'tok',
  'vercel.siteProjectId': 'prj_site',
  'vercel.teamId': 'team_1',
});

function json(status: number, body: unknown) {
  return { ok: status >= 200 && status < 300, status, json: async () => body } as Response;
}

/** Responde por método + trecho da URL, na ordem em que as rotas foram declaradas. */
function mockFetch(routes: [string, string, Response][]) {
  return jest.spyOn(global, 'fetch').mockImplementation(async (input, init) => {
    const url = String(input);
    const method = init?.method ?? 'GET';
    const hit = routes.find(([m, part]) => m === method && url.includes(part));
    if (!hit) throw new Error(`rota não mockada: ${method} ${url}`);
    return hit[2];
  });
}

afterEach(() => jest.restoreAllMocks());

describe('VercelDomainsService', () => {
  describe('modo mock (sem credenciais)', () => {
    const service = new VercelDomainsService(makeConfig({}) as never);

    it('não chama a Vercel e deixa a verificação pendente', async () => {
      const spy = jest.spyOn(global, 'fetch');
      await service.addDomain('www.cliente.com.br');
      expect(await service.getStatus('www.cliente.com.br')).toBe('VERIFYING');
      expect(spy).not.toHaveBeenCalled();
    });

    it('instrução genérica: CNAME em subdomínio, A na raiz (.com.br tem 3 rótulos)', async () => {
      expect(await service.getDnsRecords('www.cliente.com.br')).toEqual([
        { type: 'CNAME', name: 'www', value: 'cname.vercel-dns.com' },
      ]);
      expect(await service.getDnsRecords('cliente.com.br')).toEqual([
        { type: 'A', name: '@', value: '76.76.21.21' },
      ]);
    });
  });

  describe('configurado', () => {
    const service = new VercelDomainsService(configured as never);

    it('envia teamId e o token em toda chamada', async () => {
      const spy = mockFetch([['POST', '/v10/projects/prj_site/domains', json(200, {})]]);
      await service.addDomain('www.cliente.com.br');
      const [url, init] = spy.mock.calls[0];
      expect(String(url)).toContain('teamId=team_1');
      expect((init?.headers as Record<string, string>).Authorization).toBe('Bearer tok');
    });

    it('add é idempotente: 400 de domínio já presente no projeto não é erro', async () => {
      mockFetch([
        ['POST', '/domains', json(400, { error: { message: 'already exists' } })],
        ['GET', '/domains/www.cliente.com.br', json(200, { name: 'www.cliente.com.br', verified: true })],
      ]);
      await expect(service.addDomain('www.cliente.com.br')).resolves.toBeUndefined();
    });

    it('add falha quando o domínio é de outro projeto (409)', async () => {
      mockFetch([['POST', '/domains', json(409, { error: { message: 'in use' } })]]);
      await expect(service.addDomain('www.cliente.com.br')).rejects.toThrow('in use');
    });

    it('ACTIVE só com posse verificada e DNS configurado', async () => {
      mockFetch([
        ['GET', '/v9/projects/prj_site/domains/', json(200, { verified: true, apexName: 'cliente.com.br' })],
        ['GET', '/config', json(200, { misconfigured: false })],
      ]);
      expect(await service.getStatus('www.cliente.com.br')).toBe('ACTIVE');
    });

    it('DNS ainda não aponta para a Vercel = VERIFYING', async () => {
      mockFetch([
        ['GET', '/v9/projects/prj_site/domains/', json(200, { verified: true, apexName: 'cliente.com.br' })],
        ['GET', '/config', json(200, { misconfigured: true })],
      ]);
      expect(await service.getStatus('www.cliente.com.br')).toBe('VERIFYING');
    });

    it('posse não verificada tenta o verify e, falhando, fica VERIFYING', async () => {
      const spy = mockFetch([
        ['GET', '/v9/projects/prj_site/domains/', json(200, { verified: false })],
        ['POST', '/verify', json(400, { error: { message: 'no TXT' } })],
      ]);
      expect(await service.getStatus('www.cliente.com.br')).toBe('VERIFYING');
      expect(spy.mock.calls.some(([u, i]) => String(u).includes('/verify') && i?.method === 'POST')).toBe(true);
    });

    it('domínio sumido do projeto = ERROR', async () => {
      mockFetch([['GET', '/v9/projects/prj_site/domains/', json(404, {})]]);
      expect(await service.getStatus('www.cliente.com.br')).toBe('ERROR');
    });

    it('registros DNS: CNAME recomendado (rank 1) + TXT de posse, relativos à zona', async () => {
      mockFetch([
        [
          'GET',
          '/v9/projects/prj_site/domains/',
          json(200, {
            apexName: 'cliente.com.br',
            verified: false,
            verification: [
              { type: 'TXT', domain: '_vercel.cliente.com.br', value: 'vc-domain-verify=abc', reason: '' },
            ],
          }),
        ],
        [
          'GET',
          '/config',
          json(200, {
            misconfigured: true,
            recommendedCNAME: [
              { rank: 2, value: 'cname.vercel-dns.com.' },
              { rank: 1, value: 'abc123.vercel-dns-017.com.' },
            ],
          }),
        ],
      ]);
      expect(await service.getDnsRecords('www.cliente.com.br')).toEqual([
        { type: 'CNAME', name: 'www', value: 'abc123.vercel-dns-017.com.' },
        { type: 'TXT', name: '_vercel', value: 'vc-domain-verify=abc' },
      ]);
    });

    it('registros DNS: domínio raiz recebe A com o IP recomendado', async () => {
      mockFetch([
        ['GET', '/v9/projects/prj_site/domains/', json(200, { apexName: 'cliente.com.br', verified: true })],
        [
          'GET',
          '/config',
          json(200, { misconfigured: true, recommendedIPv4: [{ rank: 1, value: ['216.198.79.1'] }] }),
        ],
      ]);
      expect(await service.getDnsRecords('cliente.com.br')).toEqual([
        { type: 'A', name: '@', value: '216.198.79.1' },
      ]);
    });

    it('remove ignora 404 e nunca lança', async () => {
      mockFetch([['DELETE', '/domains/', json(404, {})]]);
      await expect(service.removeDomain('www.cliente.com.br')).resolves.toBeUndefined();
    });
  });
});
