import '@angular/compiler';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArticlesService } from '../../services/articles.service';
import { ArticleDetailComponent, collectTocItems } from './article-detail';

describe('ArticleDetailComponent', () => {
  it('should only include h1 headings in the toc', () => {
    const container = document.createElement('div');
    container.innerHTML = `
      <h1>大標題</h1>
      <p>正文</p>
      <h2>副標題</h2>
      <h3>次標題</h3>
      <h1>第二個大標題</h1>
    `;

    const items = collectTocItems(container);

    expect(items.map((item) => item.text)).toEqual([
      '大標題',
      '第二個大標題',
    ]);
  });
});

describe('ArticleDetailComponent page metadata', () => {
  const articles: Record<string, object> = {
    a: { slug: 'a', title: '文章 A', excerpt: '摘要 A', cover_image: 'https://cdn.test/a.jpg' },
    b: { slug: 'b', title: '文章 B', content: '<p>內文&nbsp;B</p>' },
    pictures: {
      slug: 'pictures',
      title: '圖片',
      content: '<img src="https://cdn.test/1.png" alt="架構圖"><a href="#x"><img src="https://cdn.test/2.png" alt="有連結的圖"></a>',
    },
  };
  const slug$ = new BehaviorSubject(convertToParamMap({ slug: 'a' }));
  const originalHead = document.head.innerHTML;

  const readMeta = () => ({
    title: document.title,
    description: document.querySelector<HTMLMetaElement>('meta[name="description"]')?.content,
    image: document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content,
    url: document.querySelector<HTMLMetaElement>('meta[property="og:url"]')?.content,
    canonical: document.querySelector<HTMLLinkElement>('link[rel="canonical"]')?.href,
  });
  const siteMeta = {
    title: "Ho-Tai's Portfolio",
    description: 'Ho-Tai Lin 的作品集：全端開發、系統架構與技術文章。',
    image: 'https://hotailin.com/og-default.jpg',
    url: undefined,
    canonical: undefined,
  };

  beforeEach(() => {
    // 直接開啟文章時，Pages Function 已把該篇的 meta 寫進 HTML
    document.head.innerHTML = `
      <title>文章 A | Ho-Tai's Portfolio</title>
      <meta name="description" content="摘要 A">
      <meta property="og:type" content="article">
      <meta property="og:title" content="文章 A | Ho-Tai's Portfolio">
      <meta property="og:description" content="摘要 A">
      <meta property="og:image" content="https://cdn.test/a.jpg">
      <meta property="og:url" content="https://hotailin.com/articles/a">
      <link rel="canonical" href="https://hotailin.com/articles/a">
    `;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.spyOn(console, 'error').mockImplementation(() => {});
    slug$.next(convertToParamMap({ slug: 'a' }));
    TestBed.configureTestingModule({
      imports: [ArticleDetailComponent],
      providers: [
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: slug$ } },
        {
          provide: ArticlesService,
          useValue: {
            getArticleBySlug: (slug: string) =>
              articles[slug] ? of({ data: articles[slug] }) : throwError(() => ({ status: 404 })),
          },
        },
      ],
    });
  });

  afterEach(() => {
    TestBed.resetTestingModule();
    document.head.innerHTML = originalHead;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('restores the site defaults when leaving an article that was opened directly', () => {
    const fixture = TestBed.createComponent(ArticleDetailComponent);
    fixture.detectChanges();
    fixture.destroy();
    expect(readMeta()).toEqual(siteMeta);
  });

  it('follows the current article when switching between articles', () => {
    const fixture = TestBed.createComponent(ArticleDetailComponent);
    fixture.detectChanges();
    slug$.next(convertToParamMap({ slug: 'b' }));
    expect(readMeta()).toEqual({
      title: "文章 B | Ho-Tai's Portfolio",
      description: '內文 B',
      image: 'https://hotailin.com/og-default.jpg',
      url: 'https://hotailin.com/articles/b',
      canonical: 'https://hotailin.com/articles/b',
    });
  });

  it('does not keep the previous article metadata when the next one is missing', async () => {
    const fixture = TestBed.createComponent(ArticleDetailComponent);
    fixture.detectChanges();
    slug$.next(convertToParamMap({ slug: 'missing' }));
    await vi.waitFor(() => expect(readMeta()).toEqual(siteMeta), { timeout: 3000 });
  });

  it('enlarges a content image, but leaves linked images to their link', () => {
    const showModal = vi.fn();
    HTMLDialogElement.prototype.showModal = showModal;
    slug$.next(convertToParamMap({ slug: 'pictures' }));
    const fixture = TestBed.createComponent(ArticleDetailComponent);
    fixture.detectChanges();
    const image = (alt: string) => fixture.nativeElement.querySelector(`[alt="${alt}"]`) as HTMLImageElement;

    image('有連結的圖').click();
    expect(showModal).not.toHaveBeenCalled();

    image('架構圖').click();
    fixture.detectChanges();
    expect(showModal).toHaveBeenCalledOnce();
    const enlarged = fixture.nativeElement.querySelector('.image-zoom img') as HTMLImageElement;
    expect(enlarged.src).toBe('https://cdn.test/1.png');
    expect(enlarged.alt).toBe('架構圖');
  });
});
