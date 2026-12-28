import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router, convertToParamMap, provideRouter } from '@angular/router';
import { Subject, of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArticlesService } from '../../../services/articles.service';
import { UploadService } from '../../../services/upload.service';
import { ArticleDetailComponent } from './article-detail';

describe('ArticleDetailComponent (editor)', () => {
  const article = { id: 7, slug: 'post', title: '標題', type: 'blog', content: '<p>內容</p>' };
  let saving: Subject<unknown>;
  const updateArticle = vi.fn();
  const createArticle = vi.fn();

  const create = (slug?: string, content = article.content) => {
    TestBed.configureTestingModule({
      imports: [ArticleDetailComponent],
      providers: [
        provideRouter([]),
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              paramMap: convertToParamMap(slug ? { slug } : {}),
              routeConfig: { path: slug ? 'edit' : 'new' },
            },
          },
        },
        { provide: UploadService, useValue: {} },
        {
          provide: ArticlesService,
          useValue: {
            getArticles: () => of({ data: null }),
            getArticleBySlug: () => of({ data: { ...article, content } }),
            updateArticle,
            createArticle,
          },
        },
      ],
    });
    const fixture = TestBed.createComponent(ArticleDetailComponent);
    fixture.autoDetectChanges();
    return fixture;
  };
  const untilSubmitted = (request: typeof updateArticle) =>
    vi.waitFor(() => expect(request).toHaveBeenCalledTimes(1));

  beforeEach(() => {
    saving = new Subject<unknown>();
    updateArticle.mockReset().mockReturnValue(saving);
    createArticle.mockReset().mockReturnValue(saving);
  });

  afterEach(() => vi.restoreAllMocks());

  it('does not treat edits made during a save as saved', async () => {
    const { componentInstance: component } = create('post');
    component.form.title = '第一版';
    void component.saveArticle();
    await untilSubmitted(updateArticle);
    component.form.title = '第二版';
    saving.next({ data: { ...article, title: '第一版' } });

    expect(updateArticle.mock.calls[0][1].title).toBe('第一版');
    expect(component.hasUnsavedChanges()).toBe(true);
  });

  it('locks the form while saving and ignores a second submit', async () => {
    const fixture = create('post');
    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    const publish = fixture.nativeElement.querySelector(
      'input[name=is_published_toggle]',
    ) as HTMLInputElement;
    expect(form.inert).toBeFalsy();

    void fixture.componentInstance.saveArticle();
    void fixture.componentInstance.saveArticle();
    await untilSubmitted(updateArticle);
    await fixture.whenStable();
    expect(form.inert).toBe(true);
    expect(publish.disabled).toBe(true);

    saving.next({ data: article });
    await fixture.whenStable();
    expect(form.inert).toBe(false);
    expect(publish.disabled).toBe(false);
    expect(fixture.componentInstance.hasUnsavedChanges()).toBe(false);
  });

  it('stays locked after creating an article until the edit page has opened', async () => {
    const { componentInstance: component } = create();
    let finishNavigation!: (value: boolean) => void;
    vi.spyOn(TestBed.inject(Router), 'navigate').mockReturnValue(
      new Promise((resolve) => (finishNavigation = resolve)),
    );
    Object.assign(component.form, { slug: 'post', title: '標題', content: '<p>內容</p>' });
    void component.saveArticle();
    await untilSubmitted(createArticle);
    saving.next({ data: article });

    expect(component.isSaving()).toBe(true);
    expect(component.hasUnsavedChanges()).toBe(false);
    finishNavigation(true);
    await vi.waitFor(() => expect(component.isSaving()).toBe(false));
  });

  describe('content image descriptions', () => {
    const FIRST = 'https://cdn.example.test/1.png';
    const SECOND = 'https://cdn.example.test/2.png';
    const content = `<p>前</p><p><img src="${FIRST}"></p><p><img src="${SECOND}" alt="原本的說明"></p>`;

    const createWithImages = async () => {
      const fixture = create('post', content);
      const root = fixture.nativeElement as HTMLElement;
      const fields = () =>
        Array.from(root.querySelectorAll<HTMLTextAreaElement>('.content-image textarea'));
      await vi.waitFor(() => expect(fields().map((f) => f.value)).toEqual(['', '原本的說明']));
      const type = (index: number, value: string) => {
        fields()[index].value = value;
        fields()[index].dispatchEvent(new Event('input'));
      };
      return { fixture, component: fixture.componentInstance, root, fields, type };
    };

    it('saves descriptions with the image they belong to', async () => {
      const { component, type } = await createWithImages();
      expect(component.hasUnsavedChanges()).toBe(false);

      type(0, '系統架構圖："前端" & 後端');
      expect(component.hasUnsavedChanges()).toBe(true);
      type(1, '');

      void component.saveArticle();
      await untilSubmitted(updateArticle);
      const saved = new DOMParser().parseFromString(
        updateArticle.mock.calls[0][1].content,
        'text/html',
      );
      expect(
        Array.from(saved.images).map((image) => [
          image.getAttribute('src'),
          image.getAttribute('alt'),
        ]),
      ).toEqual([
        [FIRST, '系統架構圖："前端" & 後端'],
        [SECOND, null],
      ]);
    });

    it('follows images that are added to or removed from the content', async () => {
      const { root, fields } = await createWithImages();
      root.querySelector('.ql-editor img')!.remove();
      await vi.waitFor(() => expect(fields().map((f) => f.value)).toEqual(['原本的說明']));

      const added = document.createElement('img');
      added.src = 'data:image/png;base64,AAAA';
      root.querySelector('.ql-editor p')!.append(added);
      await vi.waitFor(() => expect(fields().map((f) => f.value)).toEqual(['', '原本的說明']));
    });
  });
});
