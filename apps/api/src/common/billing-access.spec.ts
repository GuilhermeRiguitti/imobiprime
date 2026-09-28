import { billingAccess, isSiteOnline } from './billing-access';

const DAY = 24 * 60 * 60 * 1000;
const now = new Date('2026-09-27T12:00:00Z');
const daysAgo = (n: number) => new Date(now.getTime() - n * DAY);

describe('billingAccess', () => {
  it('ACTIVE = full, sem prazo', () => {
    expect(billingAccess({ status: 'ACTIVE', pastDueSince: null }, 7, now)).toEqual({
      access: 'full',
      graceEndsAt: null,
    });
  });

  it('PAST_DUE dentro da carência = grace, com o fim da carência', () => {
    const res = billingAccess({ status: 'PAST_DUE', pastDueSince: daysAgo(3) }, 7, now);
    expect(res.access).toBe('grace');
    expect(res.graceEndsAt).toEqual(new Date(daysAgo(3).getTime() + 7 * DAY));
  });

  it('PAST_DUE com a carência vencida = locked', () => {
    expect(billingAccess({ status: 'PAST_DUE', pastDueSince: daysAgo(8) }, 7, now).access).toBe(
      'locked',
    );
  });

  it('o instante exato do fim da carência já é locked', () => {
    expect(billingAccess({ status: 'PAST_DUE', pastDueSince: daysAgo(7) }, 7, now).access).toBe(
      'locked',
    );
  });

  it('PAST_DUE sem data conta a carência a partir de agora (a favor do cliente)', () => {
    const res = billingAccess({ status: 'PAST_DUE', pastDueSince: null }, 7, now);
    expect(res.access).toBe('grace');
    expect(res.graceEndsAt).toEqual(new Date(now.getTime() + 7 * DAY));
  });

  it('carência 0 bloqueia na hora; negativa é tratada como 0', () => {
    expect(billingAccess({ status: 'PAST_DUE', pastDueSince: now }, 0, now).access).toBe('locked');
    expect(billingAccess({ status: 'PAST_DUE', pastDueSince: now }, -5, now).access).toBe('locked');
  });

  it.each(['CANCELED', 'SUSPENDED', 'QUALQUER_OUTRO'])(
    '%s = blocked (fecha por padrão)',
    (status) => {
      expect(billingAccess({ status, pastDueSince: null }, 7, now).access).toBe('blocked');
    },
  );

  it('PENDING = pending', () => {
    expect(billingAccess({ status: 'PENDING', pastDueSince: null }, 7, now).access).toBe('pending');
  });

  it('site no ar só em full e grace', () => {
    expect(isSiteOnline('full')).toBe(true);
    expect(isSiteOnline('grace')).toBe(true);
    expect(isSiteOnline('locked')).toBe(false);
    expect(isSiteOnline('blocked')).toBe(false);
    expect(isSiteOnline('pending')).toBe(false);
  });
});
