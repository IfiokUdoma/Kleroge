import type { AuthTokens } from '@/types';
const A = 'kg_access', R = 'kg_refresh', E = 'kg_exp';
export function setTokens(tokens: AuthTokens): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(A, tokens.accessToken); localStorage.setItem(R, tokens.refreshToken);
  localStorage.setItem(E, String(Date.now() + tokens.expiresIn * 1000));
}
export function getTokens(): { accessToken: string; refreshToken: string; expiresAt: number } | null {
  if (typeof window === 'undefined') return null;
  const a = localStorage.getItem(A), r = localStorage.getItem(R), e = Number(localStorage.getItem(E) ?? 0);
  if (!a || !r) return null;
  return { accessToken: a, refreshToken: r, expiresAt: e };
}
export function clearTokens(): void {
  if (typeof window === 'undefined') return;
  [A, R, E].forEach(k => localStorage.removeItem(k));
}
