export type ApiErrorCode =
  | 'BAD_REQUEST'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'CSRF_FAILED'
  | 'NOT_FOUND'
  | 'CONFLICT'
  | 'ACCOUNT_LOCKED'
  | 'TOO_MANY_REQUESTS'
  | 'INTERNAL_ERROR';

export type ApiSuccess<T> = {
  success: true;
  message?: string;
  data?: T;
};

export type ApiError = {
  success: false;
  code: ApiErrorCode;
  message: string;
};
