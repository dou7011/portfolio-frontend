import { environment } from '../src/environments/environment';
import { SITE_URL } from '../src/app/utils/article-meta';

/** Cloudflare Pages Function：依目前已發布的文章產生 sitemap。 */
const STATIC_PATHS = ['/', '/articles', '/resume'];

async function loadPublishedArticles() {
  const articles = [];
  let totalPages = 1;

  for (let page = 1; page <= totalPages; page++) {
    const response = await fetch(`${environment.apiUrl}/articles?pageSize=100&page=${page}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) throw new Error(`articles API responded ${response.status}`);

    const { data } = await response.json();
    articles.push(...data.data);
    totalPages = data.pagination.totalPages;
  }
  return articles;
}

function toArticleEntry({ slug, published_at }) {
  const publishedAt = new Date(published_at);
  const lastmod = Number.isNaN(publishedAt.getTime())
    ? ''
    : `<lastmod>${publishedAt.toISOString()}</lastmod>`;
  return `<url><loc>${SITE_URL}/articles/${encodeURIComponent(slug)}</loc>${lastmod}</url>`;
}

export async function onRequestGet() {
  let articles;
  try {
    articles = await loadPublishedArticles();
  } catch (error) {
    // 回傳錯誤讓搜尋引擎稍後重試，避免誤以為文章都已移除
    console.error('sitemap', error);
    return new Response('Sitemap temporarily unavailable', {
      status: 503,
      headers: { 'Retry-After': '3600' },
    });
  }

  const entries = [
    ...STATIC_PATHS.map((path) => `<url><loc>${SITE_URL}${path}</loc></url>`),
    ...articles.map(toArticleEntry),
  ];
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${entries.join('\n')}
</urlset>
`;
  return new Response(xml, {
    headers: {
      'Content-Type': 'application/xml; charset=utf-8',
      'Cache-Control': 'public, max-age=3600',
    },
  });
}
