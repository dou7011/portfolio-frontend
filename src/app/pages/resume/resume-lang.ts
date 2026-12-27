import { inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Observable, distinctUntilChanged, map } from 'rxjs';

export type ResumeLang = 'zh' | 'en';

/**
 * 履歷語言以網址的 lang 參數為準，上一頁、重新整理與分享連結才會維持同一種語言。
 * 需在元件建構時呼叫。
 */
export function injectResumeLang() {
  const route = inject(ActivatedRoute);
  const router = inject(Router);

  const lang$: Observable<ResumeLang> = route.queryParamMap.pipe(
    map((params): ResumeLang => (params.get('lang') === 'en' ? 'en' : 'zh')),
    distinctUntilChanged(),
  );
  const change = (lang: ResumeLang) =>
    router.navigate([], {
      relativeTo: route,
      queryParams: { lang: lang === 'en' ? 'en' : null },
      queryParamsHandling: 'merge',
      replaceUrl: true,
    });

  return { lang$, change };
}
