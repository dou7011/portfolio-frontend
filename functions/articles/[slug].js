import { environment } from '../../src/environments/environment';
import { getArticleMeta } from '../../src/app/utils/article-meta';

/**
 * Cloudflare Pages Function：讓分享文章時顯示該篇的標題、摘要與封面。
 *
 * 社群平台的爬蟲不執行 JavaScript，只看得到 index.html 的預設 meta，
 * 因此在邊緣把文章資料寫進 HTML。API 暫時無法使用時直接回傳原本的頁面，
 * 確定沒有這篇文章時則以 404 回傳，避免搜尋引擎收錄不存在的網址。
 */

async function loadArticle(slug) {
  try {
    const url = `${environment.apiUrl}/articles/${encodeURIComponent(slug)}`;
    const response = await fetch(url, {
      signal: AbortSignal.timeout(3000),
      cf: { cacheTtlByStatus: { '200-299': 300, '300-599': 0 }, cacheEverything: true },
    });
    return { status: response.status, article: response.ok ? (await response.json()).data : null };
  } catch {
    return { status: 0, article: null };
  }
}

const setContent = (value) => ({
  element(element) {
    element.setAttribute('content', value);
  },
});

export async function onRequestGet({ params, next }) {
  const [page, { status, article }] = await Promise.all([next(), loadArticle(params.slug)]);
  if (!page.headers.get('content-type')?.includes('text/html')) return page;
  if (!article?.title && status !== 404) return page;

  const response = new Response(page.body, {
    status: status === 404 ? 404 : page.status,
    headers: page.headers,
  });
  // 回應已和 index.html 不同，不能沿用它的 ETag
  response.headers.delete('etag');
  if (status === 404) return response;

  const meta = getArticleMeta(article);

  return new HTMLRewriter()
    .on('title', {
      element(element) {
        element.setInnerContent(meta.title);
      },
    })
    .on('meta[name="description"]', setContent(meta.description))
    .on('meta[property="og:type"]', setContent('article'))
    .on('meta[property="og:title"]', setContent(meta.title))
    .on('meta[property="og:description"]', setContent(meta.description))
    .on('meta[property="og:image"]', setContent(meta.image))
    .on('head', {
      element(element) {
        // meta.url 的 slug 已做網址編碼，可安全放入屬性
        element.append(`<meta property="og:url" content="${meta.url}">`, { html: true });
        element.append(`<link rel="canonical" href="${meta.url}">`, { html: true });
      },
    })
    .transform(response);
}
