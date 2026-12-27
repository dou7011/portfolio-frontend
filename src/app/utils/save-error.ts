import { HttpErrorResponse } from '@angular/common/http';
import { ApiError } from '../models/api.interface';

/** 編輯頁儲存失敗時的說明；登入過期時提示如何在不遺失內容的情況下繼續。 */
export function getSaveErrorMessage(error: unknown, fallback: string): string {
  if (!(error instanceof HttpErrorResponse)) return fallback;
  if (error.status === 401) {
    return '登入已過期，內容仍保留在這個頁面。請在新分頁登入後，回到這裡再按一次儲存。';
  }
  return (error.error as ApiError | null)?.message ?? fallback;
}
