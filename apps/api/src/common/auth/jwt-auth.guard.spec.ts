import { UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { JwtService } from '@nestjs/jwt';
import { describe, expect, it, vi } from 'vitest';
import { JwtAuthGuard } from './jwt-auth.guard';

function createContext(authorization?: string) {
  const request = { headers: { authorization }, user: undefined as unknown };
  return {
    getHandler: () => ({}),
    getClass: () => ({}),
    switchToHttp: () => ({
      getRequest: () => request,
    }),
    request,
  };
}

describe('JwtAuthGuard', () => {
  it('allows public routes without a token', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(true),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard({} as JwtService, reflector);

    await expect(guard.canActivate(createContext() as never)).resolves.toBe(true);
  });

  it('attaches the authenticated user from a valid bearer token', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const jwtService = {
      verifyAsync: vi.fn().mockResolvedValue({
        sub: 'user-1',
        email: 'dev@viloop.local',
      }),
    } as unknown as JwtService;
    const guard = new JwtAuthGuard(jwtService, reflector);
    const context = createContext('Bearer valid-token');

    await expect(guard.canActivate(context as never)).resolves.toBe(true);
    expect(context.request.user).toEqual({
      id: 'user-1',
      email: 'dev@viloop.local',
    });
  });

  it('rejects missing tokens', async () => {
    const reflector = {
      getAllAndOverride: vi.fn().mockReturnValue(false),
    } as unknown as Reflector;
    const guard = new JwtAuthGuard({} as JwtService, reflector);

    await expect(guard.canActivate(createContext() as never)).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
