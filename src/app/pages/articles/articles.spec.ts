import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ArticlesService } from '../../services/articles.service';
import { ArticlesComponent } from './articles';

describe('ArticlesComponent', () => {
  // 每次都回傳新的物件，和真正的 API 回應一樣
  const getArticles = vi.fn((_params: { startTime?: string; endTime?: string }) =>
    of({
      data: {
        data: [],
        pagination: { totalFiltered: 0, totalPages: 1 },
        aggregations: {
          totalCategories: 2,
          totalTags: 2,
          categories: [{ name: 'blog', count: 2 }],
          tags: [{ name: 'Angular', count: 2 }],
        },
      },
    }),
  );

  beforeEach(() => {
    getArticles.mockClear();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        observe() {}
        disconnect() {}
      },
    );
    vi.spyOn(window, 'scrollTo').mockImplementation(() => {});
    TestBed.configureTestingModule({
      imports: [ArticlesComponent],
      providers: [provideRouter([]), { provide: ArticlesService, useValue: { getArticles } }],
    });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  const create = () => {
    const fixture = TestBed.createComponent(ArticlesComponent);
    document.body.appendChild(fixture.nativeElement);
    fixture.detectChanges();
    return fixture;
  };

  it.each(['.type-btn', '.tag-btn'])('keeps focus on the selected %s filter', (selector) => {
    const fixture = create();
    const button = fixture.nativeElement.querySelectorAll(selector)[1] as HTMLButtonElement;
    button.focus();
    button.click();
    fixture.detectChanges();
    expect(getArticles).toHaveBeenCalledTimes(2);
    expect(document.activeElement).toBe(button);
    expect(button.classList).toContain('active');
  });

  it('moves focus to the start date after clearing the range', () => {
    const fixture = create();
    fixture.componentInstance.changeDate('start', '2026-09-29');
    fixture.detectChanges();
    const clear = fixture.nativeElement.querySelector('.date-reset-btn') as HTMLButtonElement;
    clear.focus();
    clear.click();
    fixture.detectChanges();
    expect(document.activeElement).toBe(fixture.nativeElement.querySelector('.date-picker-input'));
  });

  it('filters by the visitor local day, matching the dates shown in the list', () => {
    const { componentInstance } = create();
    componentInstance.changeDate('start', '2026-09-29');
    componentInstance.changeDate('end', '2026-09-29');
    const { startTime, endTime } = getArticles.mock.calls.at(-1)![0];
    expect(startTime).toBe(new Date(2026, 8, 29, 0, 0, 0, 0).toISOString());
    expect(endTime).toBe(new Date(2026, 8, 29, 23, 59, 59, 999).toISOString());
  });
});
