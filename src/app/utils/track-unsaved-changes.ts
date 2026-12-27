import { DestroyRef, inject } from '@angular/core';

/**
 * 比對編輯內容與最後一次儲存的版本，並在有未儲存內容時攔下關閉分頁或重新整理。
 * 需在元件建構時呼叫；第一次 markSaved() 之前視為尚未載入，不會提醒。
 */
export function trackUnsavedChanges(takeSnapshot: () => string) {
  let savedSnapshot: string | null = null;
  const hasChanges = () => savedSnapshot !== null && takeSnapshot() !== savedSnapshot;

  const warnBeforeUnload = (event: BeforeUnloadEvent) => {
    if (hasChanges()) event.preventDefault();
  };
  window.addEventListener('beforeunload', warnBeforeUnload);
  inject(DestroyRef).onDestroy(() => window.removeEventListener('beforeunload', warnBeforeUnload));

  return {
    takeSnapshot,
    hasChanges,
    /** 儲存需要等待時，傳入送出當下的快照，等待期間的修改才不會被當成已儲存。 */
    markSaved: (snapshot = takeSnapshot()) => {
      savedSnapshot = snapshot;
    },
  };
}
