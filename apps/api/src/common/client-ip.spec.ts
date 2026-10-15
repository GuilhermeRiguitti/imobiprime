import { resolveClientIp } from './client-ip';
import { ClientIpThrottlerGuard } from './guards/client-ip-throttler.guard';

const SECRET = 's'.repeat(40);

function req(headers: Record<string, string> = {}, ip = '10.0.0.9') {
  return { ip, headers, socket: {} } as never;
}

describe('resolveClientIp', () => {
  it('usa o IP repassado pelo site quando o segredo confere', () => {
    expect(
      resolveClientIp(req({ 'x-client-ip': '203.0.113.7', 'x-site-secret': SECRET }), SECRET),
    ).toBe('203.0.113.7');
  });

  it('aceita IPv6', () => {
    expect(
      resolveClientIp(req({ 'x-client-ip': '2001:db8::1', 'x-site-secret': SECRET }), SECRET),
    ).toBe('2001:db8::1');
  });

  it.each([
    ['sem segredo', { 'x-client-ip': '203.0.113.7' }],
    ['segredo errado', { 'x-client-ip': '203.0.113.7', 'x-site-secret': 'x'.repeat(40) }],
    ['segredo de outro tamanho', { 'x-client-ip': '203.0.113.7', 'x-site-secret': 'curto' }],
    ['IP inválido', { 'x-client-ip': 'nao-e-ip', 'x-site-secret': SECRET }],
  ])('ignora o header e usa o IP da conexão: %s', (_l, headers) => {
    expect(resolveClientIp(req(headers), SECRET)).toBe('10.0.0.9');
  });

  it('sem SITE_API_SECRET configurado, nunca confia no header (dev)', () => {
    expect(resolveClientIp(req({ 'x-client-ip': '203.0.113.7', 'x-site-secret': '' }), '')).toBe(
      '10.0.0.9',
    );
  });
});

describe('ClientIpThrottlerGuard', () => {
  it('conta o rate limit pelo IP do visitante, não do servidor do site', async () => {
    const guard = Object.create(ClientIpThrottlerGuard.prototype) as ClientIpThrottlerGuard;
    const tracker = (guard as unknown as { getTracker(r: unknown): Promise<string> }).getTracker;
    await expect(tracker.call(guard, { clientIp: '203.0.113.7', ip: '10.0.0.9' })).resolves.toBe(
      '203.0.113.7',
    );
    await expect(tracker.call(guard, { ip: '10.0.0.9' })).resolves.toBe('10.0.0.9');
  });
});
