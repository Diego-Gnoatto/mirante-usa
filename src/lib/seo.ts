import { SITE_URL } from "./canonical-host";

export const SITE_NAME = "MiranteUSA";
export const DEFAULT_OG_IMAGE = `${SITE_URL}/images/universities/university-of-akron-main-campus.jpg`;
export const DEFAULT_OG_IMAGE_ALT =
  "Campus da University of Akron — MiranteUSA, guia de universidades nos EUA para brasileiros";

export function buildCanonicalUrl(pathname: string): string {
  const cleanPath = pathname.startsWith("/") ? pathname : `/${pathname}`;
  const normalized = cleanPath.length > 1 ? cleanPath.replace(/\/+$/, "") : "/";
  return `${SITE_URL}${normalized}`;
}

export function resolveAbsoluteAssetUrl(pathOrUrl?: string | null): string {
  if (!pathOrUrl || !pathOrUrl.trim()) {
    return DEFAULT_OG_IMAGE;
  }
  const trimmed = pathOrUrl.trim();
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  const cleanPath = trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  return `${SITE_URL}${cleanPath}`;
}

export function buildOrganizationAndWebsiteJsonLd(): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "Organization",
        "@id": `${SITE_URL}/#organization`,
        name: SITE_NAME,
        url: SITE_URL,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/logo-mirante-usa.svg`,
        },
        description:
          "Plataforma brasileira transparente de descoberta, comparação e simulação de custos para universidades nos Estados Unidos.",
      },
      {
        "@type": "WebSite",
        "@id": `${SITE_URL}/#website`,
        name: SITE_NAME,
        url: SITE_URL,
        inLanguage: "pt-BR",
        publisher: {
          "@id": `${SITE_URL}/#organization`,
        },
      },
    ],
  };
}

export interface BreadcrumbItem {
  name: string;
  path: string;
}

export function buildBreadcrumbJsonLd(items: BreadcrumbItem[]): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, idx) => ({
      "@type": "ListItem",
      position: idx + 1,
      name: item.name,
      item: buildCanonicalUrl(item.path),
    })),
  };
}

export function buildWebPageJsonLd(opts: {
  type?: "WebPage" | "CollectionPage" | "WebApplication";
  name: string;
  description: string;
  path: string;
}): Record<string, unknown> {
  return {
    "@context": "https://schema.org",
    "@type": opts.type ?? "WebPage",
    name: opts.name,
    description: opts.description,
    url: buildCanonicalUrl(opts.path),
    inLanguage: "pt-BR",
    isPartOf: {
      "@id": `${SITE_URL}/#website`,
    },
  };
}
