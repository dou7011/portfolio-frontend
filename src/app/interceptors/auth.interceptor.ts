import { HttpErrorResponse, HttpInterceptorFn, HttpRequest } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { ApiError } from '../models/api.interface';
import { AuthService } from '../services/auth.service';
import { readCsrfToken } from '../utils/csrf-token';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  // 僅對自家 API 附加憑證與 CSRF Token，避免洩漏給第三方網域
  if (!req.url.startsWith(`${environment.apiUrl}/`)) {
    return next(req);
  }

  const authService = inject(AuthService);
  return next(withCredentials(req)).pipe(
    catchError((error: unknown) => {
      if (!isCsrfFailure(error)) return throwError(() => error);
      // 在其他分頁重新登入後，這個分頁的 CSRF Token 會失效；向 /me 取得新的再重試一次
      return authService.verifyPermissions().pipe(switchMap(() => next(withCredentials(req))));
    }),
  );
};

function withCredentials(req: HttpRequest<unknown>): HttpRequest<unknown> {
  const csrfToken = readCsrfToken();
  return req.clone({
    withCredentials: true,
    ...(csrfToken ? { setHeaders: { 'X-CSRF-Token': csrfToken } } : {}),
  });
}

function isCsrfFailure(error: unknown): boolean {
  return (
    error instanceof HttpErrorResponse && (error.error as ApiError | null)?.code === 'CSRF_FAILED'
  );
}
