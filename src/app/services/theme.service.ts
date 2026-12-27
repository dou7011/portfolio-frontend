import { Injectable, signal } from '@angular/core';
import { readStorage, writeStorage } from '../utils/browser-storage';

const THEME_KEY = 'portfolio-theme';

/** 前台與後台共用的亮暗主題狀態，並記住使用者的選擇。 */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  private readonly darkMode = signal(false);
  readonly isDarkMode = this.darkMode.asReadonly();

  constructor() {
    const savedTheme = readStorage('localStorage', THEME_KEY);
    this.setTheme(savedTheme === 'dark' || savedTheme === null);
  }

  toggle(): void {
    this.setTheme(!this.darkMode());
  }

  private setTheme(isDark: boolean): void {
    const theme = isDark ? 'dark' : 'light';
    this.darkMode.set(isDark);
    document.documentElement.dataset['theme'] = theme;
    writeStorage('localStorage', THEME_KEY, theme);
  }
}
