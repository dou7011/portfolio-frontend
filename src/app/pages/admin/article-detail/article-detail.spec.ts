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

  const create = (slug?: string) => {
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
            getArticleBySlug: () => of({ data: article }),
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
});
