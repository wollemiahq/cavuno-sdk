/**
 * Framework-neutral `<head>` + structural JSON-LD builders for jobs-listing
 * pages. Locale-neutral pass-through: the caller supplies every
 * human-language string (title, meta description). These builders only
 * assemble the hosted STRUCTURE: meta/link descriptors, canonical, Open
 * Graph, breadcrumb + job `ItemList`.
 *
 * The SDK never decides what goes next to what. A template with two data
 * holes and a space (or `|`) between them is an English sentence with the
 * words removed — including `` `${count} ${heading} | ${boardName}` ``.
 * Pass a fully composed `title` (and `description`), same ownership.
 */
import { boardUrl, resolveJobDetailPath } from '../paths';

import type { JsonLdObject } from './job-posting';

export interface ListingHeadOptions {
  /**
   * Fully composed document title — application owns counters, particles,
   * word order, and separators (e.g. `1,225 Jobs | Acme`, `1.225 Jobs | Acme`,
   * `1,225件の求人 | 求人ボード`). The SDK does not join count/heading/board.
   */
  title: string;
  origin: string;
  /** Absolute path of THIS page, for canonical / og:url, e.g. `/jobs/robotik`. */
  path: string;
  /**
   * Meta description — fully owned by the application. Pass a sentence from
   * the board's copy source (page config, message catalog, template). The SDK
   * does not invent or case-fold this string.
   */
  description: string;
}

/**
 * Meta/link descriptors for a jobs-listing page — caller-supplied title and
 * meta description, Open Graph, and `<link rel=canonical>`. Framework-neutral:
 * map `meta`/`links` into your head manager.
 *
 * **Why `title` and `description` are both accepted composed:** a function
 * that takes a finished description but still composes its own title from
 * count/heading/boardName is incoherent — both are display sentences whose
 * arrangement is locale-dependent (Japanese counters, RTL order, …).
 */
export function listingHead(options: ListingHeadOptions) {
  const title = options.title;
  const description = options.description;
  const url = `${options.origin}${options.path}`;

  return {
    meta: [
      { title },
      { name: 'description', content: description },
      { property: 'og:title', content: title },
      { property: 'og:description', content: description },
      { property: 'og:type', content: 'website' },
      { property: 'og:url', content: url },
    ],
    links: [{ rel: 'canonical', href: url }],
  };
}

interface JobLink {
  slug: string;
  company: { slug: string } | null;
  isConfidential?: boolean | null;
  detailCompanySlug?: string | null;
  /** The job's public URL (`links.public` on a job card), in the board's URL language. */
  links?: { public?: string | null } | null;
}

/**
 * `BreadcrumbList` (+ `ItemList` of the visible jobs) JSON-LD for a listing
 * page, mirroring the structural JSON-LD the hosted board emits. The rich
 * category set (`Occupation`/`FAQPage`/`MonetaryAmountDistribution`) lives
 * in `./salary` — feed it the salary detail reads.
 *
 * Empty / single-crumb trails omit `BreadcrumbList` (same min-2 rule as
 * `createBreadcrumbJsonLd` — an empty `itemListElement` is invalid structured
 * data). Job URLs go through `resolveJobDetailPath` — `/jobs/{slug}` is always a
 * listing route, never a job detail; non-confidential company-less jobs are
 * dropped from the ItemList rather than linked to an invalid path.
 */
export function listingJsonLd(options: {
  origin: string;
  /** Breadcrumb trail; the current (last) page omits `path` → no `item` (schema.org). */
  breadcrumbs: Array<{ name: string; path?: string }>;
  jobs?: JobLink[];
  /** Board language used for localized confidential job URLs when `links.public` is absent. */
  boardLanguage?: string | null;
}): JsonLdObject[] {
  const objects: JsonLdObject[] = [];

  // Min-2: a trail of 0 or 1 crumbs is not a BreadcrumbList.
  if (options.breadcrumbs.length >= 2) {
    objects.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: options.breadcrumbs.map((crumb, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        name: crumb.name,
        ...(crumb.path ? { item: boardUrl(options.origin, crumb.path) } : {}),
      })),
    });
  }

  // Only jobs with a canonical detail URL (`/companies/{company}/jobs/{job}`
  // or the localized confidential equivalent) belong in ItemList.
  const detailUrls = (options.jobs ?? [])
    .map((job) => {
      if (job.links?.public) return job.links.public;
      const path = resolveJobDetailPath(job, options.boardLanguage);
      return path ? boardUrl(options.origin, path) : null;
    })
    .filter((url): url is string => Boolean(url));

  if (detailUrls.length > 0) {
    objects.push({
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: detailUrls.map((url, index) => ({
        '@type': 'ListItem',
        position: index + 1,
        url,
      })),
    });
  }

  return objects;
}
