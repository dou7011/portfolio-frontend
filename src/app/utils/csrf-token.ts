import { readStorage, removeStorage, writeStorage } from './browser-storage';

const CSRF_KEY = 'portfolio_csrf';

export function readCsrfToken(): string | null {
  return readStorage('sessionStorage', CSRF_KEY) ?? readCookie(CSRF_KEY);
}

export function saveCsrfToken(token: string | undefined): void {
  if (token) writeStorage('sessionStorage', CSRF_KEY, token);
}

export function clearCsrfToken(): void {
  removeStorage('sessionStorage', CSRF_KEY);
}

function readCookie(name: string): string | null {
  const prefix = `${name}=`;
  const cookie = document.cookie.split('; ').find((value) => value.startsWith(prefix));
  return cookie ? decodeURIComponent(cookie.slice(prefix.length)) : null;
}
