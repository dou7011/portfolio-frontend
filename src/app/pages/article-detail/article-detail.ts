import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  Injector,
  ViewChild,
  afterNextRender,
  computed,
  inject,
  signal,
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Meta, Title } from '@angular/platform-browser';
import { EMPTY, catchError, retry, switchMap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { timeout } from 'rxjs';
import { ArticleData } from '../../models/article.interface';
import { SITE_META, getArticleMeta } from '../../utils/article-meta';
import { ArticlesService } from '../../services/articles.service';
import { SafeHtmlPipe } from '../../pipes/safe-html.pipe';
import { QuillStylesComponent } from '../../components/quill-styles/quill-styles.component';
import { LoadingIndicatorComponent } from '../../components/loading-indicator/loading-indicator';

interface TocItem {
  id: string;
  text: string;
  level: number;
  weight: number;
}

const VIEW_DWELL_MS = 3 * 60 * 1000;
const VIEW_DEDUPE_MS = 24 * 60 * 60 * 1000;
const VIEW_STORAGE_PREFIX = 'article_viewed:';

function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

export function collectTocItems(container: HTMLElement): TocItem[] {
  const headings = Array.from(container.querySelectorAll<HTMLElement>('h1'));
  const usedIds = new Set<string>();

  return headings.map((heading, index) => {
    const level = Number(heading.tagName.charAt(1));
    const text = heading.textContent?.trim() ?? `章節 ${index + 1}`;
    const baseId = slugify(text) || `section-${index + 1}`;

    let id = baseId;
    let suffix = 1;
    while (usedIds.has(id)) {
      id = `${baseId}-${suffix++}`;
    }
    usedIds.add(id);
    heading.id = id;

    let node: Node | null = heading.nextSibling;
    const nextHeading = headings[index + 1];
    let charCount = 0;
    while (node && node !== nextHeading) {
      charCount += (node.textContent ?? '').length;
      node = node.nextSibling;
    }

    return { id, text, level, weight: Math.max(charCount, 40) };
  });
}

@Component({
  selector: 'app-article-detail',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink, SafeHtmlPipe, QuillStylesComponent, LoadingIndicatorComponent],
  templateUrl: './article-detail.html',
  styleUrl: './article-detail.css',
})
export class ArticleDetailComponent {
  private readonly route = inject(ActivatedRoute);
  private readonly articlesService = inject(ArticlesService);
  private readonly destroyRef = inject(DestroyRef);
  private readonly injector = inject(Injector);
  private readonly titleService = inject(Title);
  private readonly metaService = inject(Meta);
  private readonly document = inject(DOCUMENT);

  @ViewChild('articleBody') private readonly articleBodyRef?: ElementRef<HTMLDivElement>;
  @ViewChild('zoomDialog') private readonly zoomDialogRef?: ElementRef<HTMLDialogElement>;
  @ViewChild('galleryThumbTrack') private readonly galleryThumbTrackRef?: ElementRef<HTMLDivElement>;

  readonly article = signal<ArticleData | null>(null);
  readonly isLoading = signal(true);
  readonly errorMessage = signal('');
  readonly errorType = signal<'not-found' | 'load-error'>('not-found');

  readonly galleryImages = computed(() => this.article()?.galleryImages ?? []);
  readonly activeGalleryIndex = signal(0);
  readonly zoomedImage = signal<{ src: string; alt: string } | null>(null);
  private touchStartX = 0;

  readonly tocItems = signal<TocItem[]>([]);
  readonly activeTocIndex = signal(0);
  readonly tocProgress = signal<number[]>([]);

  private headingEls: HTMLElement[] = [];
  private sectionStarts: number[] = [];
  private sectionEnds: number[] = [];
  private contentResizeObserver?: ResizeObserver;
  private scrollFrame = 0;
  private viewSlug: string | null = null;
  private viewDwellMs = 0;
  private viewTimer?: ReturnType<typeof setInterval>;
  private readonly onScroll = () => {
    this.checkViewByScroll();
    if (this.scrollFrame) return;
    this.scrollFrame = requestAnimationFrame(() => {
      this.scrollFrame = 0;
      this.updateProgress();
    });
  };
  private readonly onResize = () => {
    this.measureSections();
    this.updateProgress();
  };

  constructor() {
    window.addEventListener('scroll', this.onScroll, { passive: true });
    window.addEventListener('resize', this.onResize, { passive: true });
    this.destroyRef.onDestroy(() => {
      this.resetPageMeta();
      window.removeEventListener('scroll', this.onScroll);
      cancelAnimationFrame(this.scrollFrame);
      window.removeEventListener('resize', this.onResize);
      this.contentResizeObserver?.disconnect();
      this.stopViewTracking();
    });
  }

  ngOnInit(): void {
    this.route.paramMap.pipe(
      switchMap((params) => {
        const slug = params.get('slug');
        this.stopViewTracking();
        this.article.set(null);
        this.isLoading.set(true);
        this.errorMessage.set('');
        this.errorType.set('not-found');
        this.tocItems.set([]);
        this.tocProgress.set([]);
        this.activeTocIndex.set(0);
        this.activeGalleryIndex.set(0);
        this.headingEls = [];
        this.sectionStarts = [];
        this.sectionEnds = [];

        if (!slug) {
          this.handleError('找不到指定的文章。', 'not-found');
          return EMPTY;
        }

        return this.articlesService.getArticleBySlug(slug).pipe(
          timeout(8000),
          retry({ count: 2, delay: 500 }),
          catchError((error: HttpErrorResponse) => {
            console.error('Failed to load article:', error);
            this.handleError(
              error.status === 404 ? '找不到指定的文章。' : '文章載入失敗，請稍後再試。',
              error.status === 404 ? 'not-found' : 'load-error',
            );
            return EMPTY;
          }),
        );
      }),
      takeUntilDestroyed(this.destroyRef),
    ).subscribe({
      next: (response) => {
        if (!response.data) {
          this.handleError('找不到指定的文章。', 'not-found');
          return;
        }

        this.article.set(response.data);
        this.updateSeoMeta(response.data);
        this.activeGalleryIndex.set(0);
        this.isLoading.set(false);
        this.startViewTracking(response.data.slug);
        // 等內文的 innerHTML 實際渲染完成後再掃描標題，避免抓不到剛插入的節點
        afterNextRender(() => this.buildToc(), { injector: this.injector });
      },
    });
  }

  // 有效閱讀：累積可見停留滿 3 分鐘，或捲到頁面底部，才算一次瀏覽；同一裝置 24 小時內只計一次
  private startViewTracking(slug?: string): void {
    if (!slug || this.hasRecentlyViewed(slug)) return;

    this.viewSlug = slug;
    this.viewDwellMs = 0;
    this.viewTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      this.viewDwellMs += 1000;
      if (this.viewDwellMs >= VIEW_DWELL_MS) this.commitView();
    }, 1000);
  }

  private stopViewTracking(): void {
    clearInterval(this.viewTimer);
    this.viewTimer = undefined;
    this.viewSlug = null;
    this.viewDwellMs = 0;
  }

  private checkViewByScroll(): void {
    if (!this.viewSlug) return;

    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    // 內容短到不需捲動時不算「滑到底」，僅能靠停留時間計次
    if (maxScroll > 0 && window.scrollY >= maxScroll - 4) this.commitView();
  }

  private commitView(): void {
    const slug = this.viewSlug;
    if (!slug) return;

    this.stopViewTracking();
    this.markViewed(slug);
    this.articlesService.recordView(slug).subscribe({
      error: (error) => console.error('Failed to record article view:', error),
    });
  }

  private hasRecentlyViewed(slug: string): boolean {
    try {
      const viewedAt = Number(localStorage.getItem(VIEW_STORAGE_PREFIX + slug));
      return viewedAt > 0 && Date.now() - viewedAt < VIEW_DEDUPE_MS;
    } catch {
      return false;
    }
  }

  private markViewed(slug: string): void {
    try {
      localStorage.setItem(VIEW_STORAGE_PREFIX + slug, String(Date.now()));
    } catch {
      // localStorage 不可用時略過去重
    }
  }

  scrollToHeading(id: string, event: Event): void {
    event.preventDefault();
    const target = document.getElementById(id);
    if (!target) return;

    const top = target.getBoundingClientRect().top + window.scrollY - 96;
    window.scrollTo({ top, behavior: 'smooth' });
  }

  scrollToTop(): void {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  setActiveGalleryImage(index: number): void {
    if (index < 0 || index >= this.galleryImages().length) return;
    this.activeGalleryIndex.set(index);
    this.scrollActiveThumbIntoView(index);
  }

  showPrevGalleryImage(): void {
    const total = this.galleryImages().length;
    if (!total) return;
    this.setActiveGalleryImage((this.activeGalleryIndex() - 1 + total) % total);
  }

  showNextGalleryImage(): void {
    const total = this.galleryImages().length;
    if (!total) return;
    this.setActiveGalleryImage((this.activeGalleryIndex() + 1) % total);
  }

  onGalleryTouchStart(event: TouchEvent): void {
    this.touchStartX = event.touches[0]?.clientX ?? 0;
  }

  // 左右滑動切換上一張／下一張，滑動距離需超過門檻才視為有效手勢
  onGalleryTouchEnd(event: TouchEvent): void {
    const endX = event.changedTouches[0]?.clientX ?? this.touchStartX;
    const deltaX = endX - this.touchStartX;
    if (Math.abs(deltaX) < 40) return;

    if (deltaX < 0) {
      this.showNextGalleryImage();
    } else {
      this.showPrevGalleryImage();
    }
  }

  // 內文是以 innerHTML 插入，圖片的點擊統一由外層容器處理；包在連結裡的圖片維持開啟連結
  openContentImage(event: Event): void {
    const target = event.target as HTMLElement;
    if (target instanceof HTMLImageElement && !target.closest('a')) this.openImage(event);
  }

  openImage(event: Event): void {
    // 避免同一次 Enter 又觸發對話框內剛取得焦點的關閉按鈕
    event.preventDefault();
    const image = event.target as HTMLImageElement;
    this.zoomedImage.set({ src: image.currentSrc || image.src, alt: image.alt });
    this.zoomDialogRef?.nativeElement.showModal();
  }

  // 小螢幕的放大圖比畫面寬，先捲到圖片中央
  centerZoomedImage(scroller: HTMLElement): void {
    scroller.scrollLeft = (scroller.scrollWidth - scroller.clientWidth) / 2;
  }

  private scrollActiveThumbIntoView(index: number): void {
    const track = this.galleryThumbTrackRef?.nativeElement;
    const thumb = track?.children[index] as HTMLElement | undefined;
    thumb?.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
  }

  private buildToc(): void {
    const container = this.articleBodyRef?.nativeElement;
    if (!container) {
      this.tocItems.set([]);
      return;
    }

    const items = collectTocItems(container);
    const headings = Array.from(container.querySelectorAll<HTMLElement>('h1'));

    // 讓鍵盤也能選到內文圖片並按 Enter 放大
    container.querySelectorAll<HTMLImageElement>('img').forEach((image) => {
      if (!image.closest('a')) image.tabIndex = 0;
    });

    this.headingEls = headings;
    this.tocItems.set(items);
    this.tocProgress.set(items.map(() => 0));
    this.activeTocIndex.set(0);

    if (!items.length) return;

    this.measureSections();
    this.updateProgress();

    // 內文圖片是非同步載入,高度會在渲染後才變動,需監聽容器尺寸變化重新量測區間
    this.contentResizeObserver?.disconnect();
    this.contentResizeObserver = new ResizeObserver(() => {
      this.measureSections();
      this.updateProgress();
    });
    this.contentResizeObserver.observe(container);
  }

  private measureSections(): void {
    const container = this.articleBodyRef?.nativeElement;
    if (!container || !this.headingEls.length) return;

    this.sectionStarts = this.headingEls.map((el) => el.getBoundingClientRect().top + window.scrollY);
    const containerBottom = container.getBoundingClientRect().bottom + window.scrollY;
    this.sectionEnds = this.sectionStarts.map((start, index) =>
      index < this.sectionStarts.length - 1 ? this.sectionStarts[index + 1] : containerBottom,
    );
  }

  private updateProgress(): void {
    if (!this.sectionStarts.length) return;

    // 捲到底時強制填滿，避免內容底部離最大捲動距離太近而永遠補不到 100%
    const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
    const isAtBottom = window.scrollY >= maxScroll - 4;

    if (isAtBottom) {
      this.tocProgress.set(this.sectionStarts.map(() => 1));
      this.activeTocIndex.set(this.sectionStarts.length - 1);
      return;
    }

    const readLine = window.scrollY + 140;
    let activeIndex = 0;

    const progress = this.sectionStarts.map((start, index) => {
      const end = this.sectionEnds[index];
      const length = Math.max(end - start, 1);

      if (readLine <= start) return 0;
      if (readLine >= end) {
        activeIndex = index;
        return 1;
      }

      activeIndex = index;
      return (readLine - start) / length;
    });

    this.tocProgress.set(progress);
    this.activeTocIndex.set(activeIndex);
  }

  formatDate(value?: string | null): string {
    if (!value) return '未設定日期';

    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return '未設定日期';

    return new Intl.DateTimeFormat('zh-TW', {
      year: 'numeric',
      month: 'short',
      day: '2-digit',
    }).format(date);
  }

  private handleError(message: string, type: 'not-found' | 'load-error'): void {
    this.errorMessage.set(message);
    this.errorType.set(type);
    this.isLoading.set(false);
    this.resetPageMeta();
  }

  private updateSeoMeta(article: ArticleData): void {
    const meta = getArticleMeta(article);
    this.setPageMeta(meta, 'article');
    this.metaService.updateTag({ property: 'og:url', content: meta.url });

    let canonical = this.document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = this.document.createElement('link');
      canonical.rel = 'canonical';
      this.document.head.appendChild(canonical);
    }
    canonical.href = meta.url;
  }

  // 直接開啟文章時，HTML 已由 Pages Function 換成該篇的資訊，
  // 因此離開時要還原成固定的網站預設值，不能沿用進站當下讀到的內容。
  private resetPageMeta(): void {
    this.setPageMeta(SITE_META, 'website');
    this.metaService.removeTag('property="og:url"');
    this.document.head.querySelector('link[rel="canonical"]')?.remove();
  }

  private setPageMeta(meta: typeof SITE_META, type: 'article' | 'website'): void {
    this.titleService.setTitle(meta.title);
    this.metaService.updateTag({ name: 'description', content: meta.description });
    this.metaService.updateTag({ property: 'og:type', content: type });
    this.metaService.updateTag({ property: 'og:title', content: meta.title });
    this.metaService.updateTag({ property: 'og:description', content: meta.description });
    this.metaService.updateTag({ property: 'og:image', content: meta.image });
  }
}
