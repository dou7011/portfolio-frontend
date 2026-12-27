import { ChangeDetectionStrategy, Component, DestroyRef, inject } from '@angular/core';
import { Meta, Title } from '@angular/platform-browser';
import { RouterLink } from '@angular/router';
import { SITE_META } from '../../utils/article-meta';

@Component({
  selector: 'app-not-found',
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [RouterLink],
  templateUrl: './not-found.html',
  styleUrl: './not-found.css',
})
export class NotFoundComponent {
  constructor() {
    const title = inject(Title);
    const meta = inject(Meta);

    title.setTitle(`找不到頁面 | ${SITE_META.title}`);
    // 靜態網站對未知網址一律回傳 200，用 noindex 告訴搜尋引擎不要收錄
    meta.updateTag({ name: 'robots', content: 'noindex' });

    inject(DestroyRef).onDestroy(() => {
      title.setTitle(SITE_META.title);
      meta.removeTag('name="robots"');
    });
  }
}
