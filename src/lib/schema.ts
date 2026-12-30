import { site } from '../site.config';
import { absUrl, defaultOgImage } from './seo';
import { isoDate } from './dates';

/**
 * JSON-LD 生成器。只有 components/JsonLd.astro 负责把它写进页面。
 * 实体统一用 @id：Person 只在首页与关于页完整定义一次，
 * 其他页面的 author / provider / about 都只引用 personId，全站指向同一个人。
 */

type Json = Record<string, unknown>;

const base = site.brand.url.replace(/\/$/, '');

export const personId = `${base}/#person`;
export const websiteId = `${base}/#website`;

export function person(): Json {
  const node: Json = {
    '@type': 'Person',
    '@id': personId,
    name: site.brand.name,
    alternateName: [...site.brand.altName],
    description: site.brand.description,
    url: `${base}/`,
  };
  if (site.brand.sameAs.length > 0) node.sameAs = [...site.brand.sameAs];
  return node;
}

export function website(): Json {
  return {
    '@type': 'WebSite',
    '@id': websiteId,
    name: site.brand.name,
    alternateName: [...site.brand.altName],
    description: site.brand.description,
    url: `${base}/`,
    inLanguage: site.brand.locale,
    publisher: { '@id': personId },
  };
}

function pageNode(type: 'ProfilePage' | 'AboutPage' | 'ContactPage' | 'CollectionPage', path: string, name: string, description: string): Json {
  return {
    '@type': type,
    '@id': absUrl(path),
    url: absUrl(path),
    name,
    description,
    inLanguage: site.brand.locale,
    isPartOf: { '@id': websiteId },
    about: { '@id': personId },
    mainEntity: { '@id': personId },
  };
}

export function profilePage(path: string, opts: { name: string; description: string }): Json {
  return pageNode('ProfilePage', path, opts.name, opts.description);
}

export function aboutPage(path: string, opts: { name: string; description: string }): Json {
  return pageNode('AboutPage', path, opts.name, opts.description);
}

export function contactPage(path: string, opts: { name: string; description: string }): Json {
  return pageNode('ContactPage', path, opts.name, opts.description);
}

export function collectionPage(
  path: string,
  opts: { name: string; description: string; items?: { name: string; url: string }[] },
): Json {
  const node = pageNode('CollectionPage', path, opts.name, opts.description);
  if (opts.items && opts.items.length > 0) {
    node.mainEntity = {
      '@type': 'ItemList',
      itemListElement: opts.items.map((item, i) => ({
        '@type': 'ListItem',
        position: i + 1,
        name: item.name,
        url: absUrl(item.url),
      })),
    };
  }
  return node;
}

export function article(opts: {
  path: string;
  headline: string;
  description: string;
  publishedAt: Date;
  updatedAt: Date;
  image?: string;
}): Json {
  const url = absUrl(opts.path);
  return {
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: opts.headline,
    description: opts.description,
    datePublished: isoDate(opts.publishedAt),
    dateModified: isoDate(opts.updatedAt),
    inLanguage: site.brand.locale,
    author: { '@id': personId },
    publisher: { '@id': personId },
    image: opts.image ? absUrl(opts.image) : defaultOgImage(),
    url,
    mainEntityOfPage: url,
    isPartOf: { '@id': websiteId },
  };
}

export function service(
  tiers: {
    name: string;
    summary: string;
    tier: string;
    priceFrom: number;
    priceUnit: string;
    priceRange: string;
  }[],
): Json {
  return {
    '@type': 'Service',
    '@id': `${base}/services/#service`,
    name: `${site.brand.name}：${site.brand.tagline}`,
    serviceType: 'AI带货短视频工作流与独立站搭建',
    description: site.brand.description,
    url: absUrl('/services/'),
    provider: { '@id': personId },
    hasOfferCatalog: {
      '@type': 'OfferCatalog',
      name: '服务包',
      itemListElement: tiers.map((t) => ({
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: t.name,
          description: t.summary,
          url: `${absUrl('/services/')}#${t.tier}`,
        },
        priceCurrency: 'CNY',
        price: t.priceFrom,
        priceSpecification: {
          '@type': 'UnitPriceSpecification',
          priceCurrency: 'CNY',
          price: t.priceFrom,
          ...(t.priceUnit === '起' ? {} : { unitText: t.priceUnit }),
        },
        description: t.priceRange,
      })),
    },
  };
}

export function faqPage(path: string, faqs: { q: string; a: string }[]): Json {
  return {
    '@type': 'FAQPage',
    '@id': `${absUrl(path)}#faq`,
    url: absUrl(path),
    mainEntity: faqs.map((f) => ({
      '@type': 'Question',
      name: f.q,
      acceptedAnswer: { '@type': 'Answer', text: f.a },
    })),
  };
}
