import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet, RouterLink, RouterLinkActive } from '@angular/router';
import { Router } from '@angular/router';
import { ThemeService } from '../../../services/theme.service';

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [CommonModule, RouterOutlet, RouterLink, RouterLinkActive], // 🌟 引入路由相關模組
  templateUrl: './admin.html',
  styleUrl: './admin.css'
})
export class AdminComponent {
  private router = inject(Router);
  private readonly themeService = inject(ThemeService);
  public isLogoutModalOpen = false;
  public readonly isDarkMode = this.themeService.isDarkMode;
  public readonly expandedMenus = new Set<string>(['identity']);

  toggleTheme() {
    this.themeService.toggle();
  }

  toggleMenu(menuPath: string): void {
    if (this.expandedMenus.has(menuPath)) {
      this.expandedMenus.delete(menuPath);
    } else {
      this.expandedMenus.add(menuPath);
    }
  }

  isMenuExpanded(menuPath: string): boolean {
    return this.expandedMenus.has(menuPath);
  }

  public menuItems = [
    { name: '履歷管理', path: 'resume' },
    {
      name: '身分管理',
      path: 'identity',
      children: [
        { name: '使用者管理', path: 'users' },
        { name: '角色管理', path: 'roles' },
        { name: '權限管理', path: 'permissions' },
      ],
    },
    { name: '文章管理', path: 'articles' },
    // { name: '系統設定', path: 'settings' }
  ];

  onLogout() {
    this.isLogoutModalOpen = true;
  }

  closeLogoutModal() {
    this.isLogoutModalOpen = false;
  }

  confirmLogout() {
    this.isLogoutModalOpen = false;
    // 先離開編輯頁再登出，讓未儲存的內容有機會被攔下
    this.router.navigate(['/logout']);
  }
}