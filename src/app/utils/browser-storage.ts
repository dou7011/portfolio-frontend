type StorageArea = 'localStorage' | 'sessionStorage';

// 使用者封鎖網站資料時，光是讀取 window.localStorage 就會拋出錯誤；
// 這裡統一攔截，讓網站在無法保存偏好的情況下仍可正常使用。
export function readStorage(area: StorageArea, key: string): string | null {
  try {
    return window[area].getItem(key);
  } catch {
    return null;
  }
}

export function writeStorage(area: StorageArea, key: string, value: string): void {
  try {
    window[area].setItem(key, value);
  } catch {
    // 無法保存時略過
  }
}

export function removeStorage(area: StorageArea, key: string): void {
  try {
    window[area].removeItem(key);
  } catch {
    // 無法存取時略過
  }
}
