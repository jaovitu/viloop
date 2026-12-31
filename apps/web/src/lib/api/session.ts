import type { UserDto } from '@viloop/shared';
import type { ApiMode, AuthSession } from './types';

const TOKEN_KEY = 'viloop.token';
const USER_KEY = 'viloop.user';
const MODE_KEY = 'viloop.apiMode';

function canUseStorage(): boolean {
  return typeof window !== 'undefined';
}

export function getStoredToken(): string | null {
  if (!canUseStorage()) return null;
  return window.localStorage.getItem(TOKEN_KEY);
}

export function getStoredUser(): UserDto | null {
  if (!canUseStorage()) return null;
  const raw = window.localStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as UserDto;
  } catch {
    return null;
  }
}

export function persistSession(session: AuthSession): void {
  if (!canUseStorage()) return;
  window.localStorage.setItem(TOKEN_KEY, session.token);
  window.localStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function clearSession(): void {
  if (!canUseStorage()) return;
  window.localStorage.removeItem(TOKEN_KEY);
  window.localStorage.removeItem(USER_KEY);
}

export function persistApiMode(mode: ApiMode): void {
  if (!canUseStorage()) return;
  window.sessionStorage.setItem(MODE_KEY, mode);
}

export function getPersistedApiMode(): ApiMode | null {
  if (!canUseStorage()) return null;
  const value = window.sessionStorage.getItem(MODE_KEY);
  return value === 'live' || value === 'fallback' ? value : null;
}
