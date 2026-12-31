import { ConflictException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DEFAULT_USER_EMAIL, DEFAULT_USER_PASSWORD } from './auth.constants';
import { AuthService } from './auth.service';
import { hashPassword, verifyPassword } from './password';

describe('password hashing', () => {
  it('hashes and verifies a password', async () => {
    const hash = await hashPassword('secret-pass');
    expect(hash.startsWith('scrypt$')).toBe(true);
    await expect(verifyPassword('secret-pass', hash)).resolves.toBe(true);
    await expect(verifyPassword('wrong-pass', hash)).resolves.toBe(false);
  });
});

describe('AuthService', () => {
  const prisma = {
    user: {
      findUnique: vi.fn(),
      create: vi.fn(),
    },
  };
  const jwtService = {
    signAsync: vi.fn(),
  };

  let service: AuthService;

  beforeEach(() => {
    vi.clearAllMocks();
    service = new AuthService(
      prisma as never,
      jwtService as unknown as JwtService,
    );
  });

  it('registers a new user and returns a JWT', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({
      id: 'user-1',
      email: 'ana@viloop.local',
      name: 'Ana',
      credits: 100,
    });
    jwtService.signAsync.mockResolvedValue('token-123');

    const result = await service.register({
      email: 'Ana@Viloop.Local',
      password: 'secret1',
      name: 'Ana',
    });

    expect(prisma.user.create).toHaveBeenCalled();
    expect(result.accessToken).toBe('token-123');
    expect(result.user.email).toBe('ana@viloop.local');
  });

  it('rejects duplicated emails', async () => {
    prisma.user.findUnique.mockResolvedValue({ id: 'user-1' });

    await expect(
      service.register({ email: 'ana@viloop.local', password: 'secret1' }),
    ).rejects.toBeInstanceOf(ConflictException);
  });

  it('logs in with the default local user password', async () => {
    const passwordHash = await hashPassword(DEFAULT_USER_PASSWORD);
    prisma.user.findUnique.mockResolvedValue({
      id: 'dev-user',
      email: DEFAULT_USER_EMAIL,
      name: 'Dev Viloop',
      credits: 100,
      passwordHash,
    });
    jwtService.signAsync.mockResolvedValue('dev-token');

    const result = await service.login({
      email: DEFAULT_USER_EMAIL,
      password: DEFAULT_USER_PASSWORD,
    });

    expect(result.accessToken).toBe('dev-token');
    expect(result.user.id).toBe('dev-user');
  });

  it('rejects invalid login credentials', async () => {
    prisma.user.findUnique.mockResolvedValue(null);

    await expect(
      service.login({ email: 'missing@viloop.local', password: 'secret1' }),
    ).rejects.toBeInstanceOf(UnauthorizedException);
  });

  it('creates the default user when it does not exist', async () => {
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockResolvedValue({ id: 'dev-user' });

    await service.ensureDefaultUser();

    expect(prisma.user.create).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ email: DEFAULT_USER_EMAIL }),
      }),
    );
  });
});
