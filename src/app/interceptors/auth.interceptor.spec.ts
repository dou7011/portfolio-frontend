import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { environment } from '../../environments/environment';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  const resumeUrl = `${environment.apiUrl}/resume`;
  const meUrl = `${environment.apiUrl}/auth/me`;
  const csrfFailed = { success: false, code: 'CSRF_FAILED', message: 'CSRF 驗證失敗' };
  let http: HttpClient;
  let backend: HttpTestingController;

  beforeEach(() => {
    sessionStorage.setItem('portfolio_csrf', 'old-token');
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
      ],
    });
    http = TestBed.inject(HttpClient);
    backend = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    backend.verify();
    sessionStorage.clear();
  });

  it('retries once with a fresh token after signing in from another tab', () => {
    const next = vi.fn();
    http.put(resumeUrl, {}).subscribe(next);

    const first = backend.expectOne(resumeUrl);
    expect(first.request.headers.get('X-CSRF-Token')).toBe('old-token');
    first.flush(csrfFailed, { status: 403, statusText: 'Forbidden' });
    backend.expectOne(meUrl).flush({ success: true, data: { csrfToken: 'new-token' } });

    const second = backend.expectOne(resumeUrl);
    expect(second.request.headers.get('X-CSRF-Token')).toBe('new-token');
    second.flush({ success: true });
    expect(next).toHaveBeenCalledWith({ success: true });
  });

  it('reports an expired session instead of a CSRF failure', () => {
    const error = vi.fn();
    http.put(resumeUrl, {}).subscribe({ error });
    backend.expectOne(resumeUrl).flush(csrfFailed, { status: 403, statusText: 'Forbidden' });
    backend.expectOne(meUrl).flush({}, { status: 401, statusText: 'Unauthorized' });
    expect(error.mock.calls[0][0].status).toBe(401);
  });

  it('does not attach credentials to other origins', () => {
    http.get('https://example.test/data').subscribe();
    const { request } = backend.expectOne('https://example.test/data');
    expect(request.withCredentials).toBe(false);
    expect(request.headers.has('X-CSRF-Token')).toBe(false);
  });

  it('still sends requests when browser storage is blocked', () => {
    vi.spyOn(window, 'sessionStorage', 'get').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError');
    });
    http.get(resumeUrl).subscribe();
    expect(backend.expectOne(resumeUrl).request.headers.has('X-CSRF-Token')).toBe(false);
  });
});
