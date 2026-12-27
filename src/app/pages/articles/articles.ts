import { AfterViewInit, ChangeDetectionStrategy, Component, DestroyRef, ElementRef, OnDestroy, ViewChild, computed, inject, signal } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { RouterLink } from '@angular/router';
import { retry } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ArticleData } from '../../models/article.interface';
import { ArticlesService } from '../../services/articles.service';
import { LoadingIndicatorComponent } from '../../components/loading-indicator/loading-indicator';

@Component({
  selector: 'app-articles',
  changeDetection: ChangeDetectionStrategy.OnPush,
  standalone: true,
  imports: [RouterLink, LoadingIndicatorComponent],
  templateUrl: './articles.html',
  styleUrl: './articles.css',
})
export class ArticlesComponent implements AfterViewInit, OnDestroy {
  private readonly articlesService = inject(ArticlesService);
  private readonly destroyRef = inject(DestroyRef);
  private tagListResizeObserver?: ResizeObserver;
  private requestVersion = 0;

  @ViewChild('tagList') private tagList?: ElementRef<HTMLDivElement>;
  @ViewChild('startInput') private startInput?: ElementRef<HTMLInputElement>;
  @ViewChild('tagMoreButton') private tagMoreButton?: ElementRef<HTMLButtonElement>;

  readonly articles = signal<ArticleData[]>([]);
  readonly typeOptions = signal<{ name: string; count: number }[]>([{ name: 'all', count: 0 }]);
  readonly tagOptions = signal<{ name: string; count: number }[]>([{ name: 'all', count: 0 }]);
  readonly selectedType = signal('all');
  readonly selectedTag = signal('all');
  readonly startDate = signal('');
  readonly endDate = signal('');
  readonly page = signal(1);
  readonly totalPages = signal(1);
  readonly totalCount = signal(0);
  readonly isLoading = signal(false);
  readonly loadError = signal(false);
  readonly isTypesExpanded = signal(false);
  readonly isTagsExpanded = signal(false);
  readonly isTagsOverflowing = signal(false);
  readonly isFilterPanelOpen = signal(false);
  readonly activeFilterCount = computed(() => {
    let count = 0;
    if (this.selectedType() !== 'all') count++;
    if (this.selectedTag() !== 'all') count++;
    if (this.startDate() || this.endDate()) count++;
    return count;
  });

  toggleFilterPanel(): void {
    this.isFilterPanelOpen.update((value) => !value);
    requestAnimationFrame(() => this.updateTagOverflow());
  }

  ngOnInit(): void {
    this.loadArticles();
  }

  ngAfterViewInit(): void {
    const tagList = this.tagList?.nativeElement;
    if (!tagList) return;

    this.tagListResizeObserver = new ResizeObserver(() => this.updateTagOverflow());
    this.tagListResizeObserver.observe(tagList);
    requestAnimationFrame(() => this.updateTagOverflow());
  }

  ngOnDestroy(): void {
    this.tagListResizeObserver?.disconnect();
  }

  toggleTypes(): void {
    this.isTypesExpanded.update((value) => !value);
  }

  toggleTags(): void {
    this.isTagsExpanded.update((value) => !value);
    requestAnimationFrame(() => {
      this.updateTagOverflow();
      if (this.isTagsExpanded()) {
        this.tagMoreButton?.nativeElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      }
    });
  }

  changeType(type: string): void {
    this.selectedType.set(type);
    this.selectedTag.set('all');
    this.isTagsExpanded.set(false);
    this.isTagsOverflowing.set(false);
    this.page.set(1);
    this.scrollToResults();
    this.loadArticles();
  }

  changeTag(tag: string): void {
    this.selectedTag.set(tag);
    this.page.set(1);
    this.scrollToResults();
    this.loadArticles();
  }

  changeDate(boundary: 'start' | 'end', value: string): void {
    if (boundary === 'start') {
      this.startDate.set(value);
    } else {
      this.endDate.set(value);
    }

    this.selectedTag.set('all');
    this.isTagsExpanded.set(false);
    this.isTagsOverflowing.set(false);
    this.page.set(1);
    this.scrollToResults();
    this.loadArticles();
  }

  openDatePicker(input: HTMLInputElement): void {
    if (!input) return;
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker();
        return;
      } catch {
        // Fallback for browsers blocking showPicker
      }
    }
    input.focus();
    input.click();
  }

  clearDateRange(): void {
    if (!this.startDate() && !this.endDate()) {
      return;
    }

    this.startDate.set('');
    this.endDate.set('');
    this.page.set(1);
    // 清除按鈕會隨即消失，先把焦點移回日期欄位，避免鍵盤使用者回到頁首
    this.startInput?.nativeElement.focus({ preventScroll: true });
    this.scrollToResults();
    this.loadArticles();
  }

  retryLoadArticles(): void {
    this.loadArticles();
  }

  formatFilterDate(value: string): string {
    if (!value) {
      return '';
    }

    const date = new Date(`${value}T00:00:00Z`);
    if (Number.isNaN(date.getTime())) {
      return '';
    }

    const y = date.getUTCFullYear();
    const m = String(date.getUTCMonth() + 1).padStart(2, '0');
    const d = String(date.getUTCDate()).padStart(2, '0');
    return `${y}.${m}.${d}`;
  }

  changePage(page: number): void {
    if (page < 1 || page > this.totalPages()) {
      return;
    }

    this.page.set(page);
    this.scrollToResults();
    this.loadArticles();
  }

  formatDate(value?: string | null): string {
    if (!value) {
      return '—';
    }

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      return '—';
    }

    return `${date.getFullYear()}.${String(date.getMonth() + 1).padStart(2, '0')}.${String(
      date.getDate(),
    ).padStart(2, '0')}`;
  }

  getFallbackType(article: ArticleData): string {
    return article.type || 'PROJECT';
  }

  private loadArticles(): void {
    const requestVersion = ++this.requestVersion;
    this.isLoading.set(true);
    this.loadError.set(false);

    this.articlesService
    .getArticles({
      page: this.page(),
      pageSize: 10,
      type: this.selectedType() === 'all' ? undefined : this.selectedType(),
      tag: this.selectedTag() === 'all' ? undefined : this.selectedTag(),
      is_published: 1,
      startTime: this.toStartTime(this.startDate()),
      endTime: this.toEndTime(this.endDate()),
    })
    .pipe(
      retry({ count: 2, delay: 500 }),
      takeUntilDestroyed(this.destroyRef),
    )
    .subscribe({
      next: (response) => {
        if (requestVersion !== this.requestVersion) return;
        const responseData = response?.data;
        if (!responseData) {
          this.handleLoadError();
          return;
        }

        const { data: items, pagination, aggregations } = responseData;

        this.articles.set(items);
        this.totalPages.set(pagination.totalPages > 0 ? pagination.totalPages : 1);
        
        // 1. 頂部「文章庫 X 篇結果」：綁定實際過濾後的結果
        this.totalCount.set(pagination.totalFiltered); 

        // 2. 左側「全部文章」：綁定不受 Type/Tag 影響的日期總數
        const allTypes = [
          { name: 'all', count: aggregations.totalCategories },
          ...aggregations.categories
        ];

        // 3. 左側「All 標籤」：綁定不受 Tag 影響的分類/日期總數
        const allTags = [
          { name: 'all', count: aggregations.totalTags },
          ...aggregations.tags
        ];

        this.typeOptions.set(allTypes);
        this.tagOptions.set(allTags);
        requestAnimationFrame(() => this.updateTagOverflow());
        
        this.isLoading.set(false);
      },
      error: (error: HttpErrorResponse) => {
        if (requestVersion !== this.requestVersion) return;
        console.error('Failed to load articles:', error);
        this.handleLoadError();
      },
    });
  }

  private handleLoadError(): void {
    this.articles.set([]);
    this.totalPages.set(1);
    this.loadError.set(true);
    this.isLoading.set(false);
  }

  private scrollToResults(): void {
    const layout = document.querySelector('.layout-wrapper');
    if (!layout) {
      return;
    }

    const sidebar = document.querySelector('.sidebar');
    const sidebarTop = sidebar ? Number.parseFloat(getComputedStyle(sidebar).top) : Number.NaN;
    const offset = Number.isFinite(sidebarTop) ? sidebarTop : 24;
    const top = layout.getBoundingClientRect().top + window.scrollY - offset;
    window.scrollTo({ top: Math.max(top, 0), behavior: 'smooth' });
  }

  private toStartTime(value: string): string | undefined {
    return this.toIsoTime(value, '00:00:00.000');
  }

  private toEndTime(value: string): string | undefined {
    return this.toIsoTime(value, '23:59:59.999');
  }

  // 列表顯示的是瀏覽者當地日期，篩選也要以當地的一天為範圍
  private toIsoTime(date: string, time: string): string | undefined {
    const value = new Date(`${date}T${time}`);
    return Number.isNaN(value.getTime()) ? undefined : value.toISOString();
  }

  private updateTagOverflow(): void {
    if (this.isTagsExpanded()) return;

    const tagList = this.tagList?.nativeElement;
    if (!tagList) return;

    this.isTagsOverflowing.set(tagList.scrollHeight > tagList.clientHeight + 1);
  }
}
