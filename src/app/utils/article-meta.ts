export const SITE_URL = 'https://hotailin.com';

/** 網站預設的分享資訊，需與 src/index.html 的 meta 一致。 */
export const SITE_META = {
  title: "Ho-Tai's Portfolio",
  description: 'Ho-Tai Lin 的作品集：全端開發、系統架構與技術文章。',
  image: `${SITE_URL}/og-default.jpg`,
};

interface ArticleMetaSource {
  slug: string;
  title: string;
  excerpt?: string | null;
  content?: string | null;
  cover_image?: string | null;
}

/** 文章的分享資訊；前端與 functions/articles/[slug].js 共用同一套規則。 */
export function getArticleMeta(article: ArticleMetaSource) {
  const plainContent = (article.content ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    title: `${article.title} | ${SITE_META.title}`,
    description: (article.excerpt?.trim() || plainContent).slice(0, 160),
    image: article.cover_image?.trim() || SITE_META.image,
    url: `${SITE_URL}/articles/${encodeURIComponent(article.slug)}`,
  };
}
