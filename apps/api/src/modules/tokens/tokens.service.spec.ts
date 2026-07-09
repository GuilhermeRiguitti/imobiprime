import { BadRequestException } from '@nestjs/common';
import { TokensService } from './tokens.service';

function makePrisma() {
  return {
    actionToken: {
      create: jest.fn().mockResolvedValue({}),
      updateMany: jest.fn().mockResolvedValue({ count: 0 }),
      update: jest.fn().mockResolvedValue({}),
      findUnique: jest.fn(),
    },
  };
}

const future = new Date(Date.now() + 60 * 60 * 1000);
const past = new Date(Date.now() - 60 * 60 * 1000);

describe('TokensService', () => {
  let prisma: ReturnType<typeof makePrisma>;
  let service: TokensService;

  beforeEach(() => {
    prisma = makePrisma();
    service = new TokensService(prisma as never);
  });

  it('create invalida tokens anteriores do mesmo tipo (só o link mais recente vale)', async () => {
    const { token } = await service.create('invite', 'u1', 't1');
    expect(token).toHaveLength(64); // randomBytes(32).hex
    expect(prisma.actionToken.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { userId: 'u1', type: 'invite', usedAt: null } }),
    );
  });

  it('validate rejeita token inexistente', async () => {
    prisma.actionToken.findUnique.mockResolvedValue(null);
    await expect(service.validate('x', 'invite')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('validate rejeita token de TIPO errado (reset não abre convite)', async () => {
    prisma.actionToken.findUnique.mockResolvedValue({
      type: 'password_reset',
      usedAt: null,
      expiresAt: future,
      user: {},
    });
    await expect(service.validate('x', 'invite')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('validate rejeita token já utilizado', async () => {
    prisma.actionToken.findUnique.mockResolvedValue({
      type: 'invite',
      usedAt: new Date(),
      expiresAt: future,
      user: {},
    });
    await expect(service.validate('x', 'invite')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('validate rejeita token expirado', async () => {
    prisma.actionToken.findUnique.mockResolvedValue({
      type: 'invite',
      usedAt: null,
      expiresAt: past,
      user: {},
    });
    await expect(service.validate('x', 'invite')).rejects.toBeInstanceOf(BadRequestException);
  });

  it('consume marca o token como usado', async () => {
    prisma.actionToken.findUnique.mockResolvedValue({
      id: 'tok1',
      type: 'invite',
      usedAt: null,
      expiresAt: future,
      user: {},
    });
    await service.consume('x', 'invite');
    expect(prisma.actionToken.update).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: 'tok1' } }),
    );
  });
});
