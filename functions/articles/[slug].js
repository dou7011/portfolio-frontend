import { getArticleMeta } from '../../src/app/utils/article-meta';

/**
 * Cloudflare Pages Function：讓分享文章時顯示該篇的標題、摘要與封面。
 *
 * 社群平台的爬蟲不執行 JavaScript，只看得到 index.html 的預設 meta，
 * 因此在邊緣把文章資料寫進 HTML。取不到文章時直接回傳原本的頁面。
 */
const API_URL = 'https://api.hotailin.com/api/articles';

async function loadArticle(slug) {
  try {
    const response = await fetch(`${API_URL}/${encodeURIComponent(slug)}`, {
      signal: AbortSignal.timeout(3000),
      cf: { cacheTtlByStatus: { '200-299': 300, '300-599': 0 }, cacheEverything: true },
    });
    return response.ok ? (await response.json()).data : null;
  } catch {
    return null;
  }
}

const setContent = (value) => ({
  element(element) {
    element.setAttribute('content', value);
  },
});

export async function onRequestGet({ params, next }) {
  const [page, article] = await Promise.all([next(), loadArticle(params.slug)]);
  if (!article?.title || !page.headers.get('content-type')?.includes('text/html')) return page;

  const meta = getArticleMeta(article);
  const response = new Response(page.body, page);
  // 內容已依文章改寫，不能沿用 index.html 的 ETag
  response.headers.delete('etag');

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
