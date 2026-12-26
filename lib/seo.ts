import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";

export type PageSeo = {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  openGraphType?: "website" | "article";
};

export type PageSchemaOptions = {
  mainEntity?: Record<string, unknown>;
  entities?: Record<string, unknown>[];
};

const organizationId = `${SITE_URL}/#neurivon`;
const websiteId = `${SITE_URL}/#website`;

function getPageUrl(path: string) {
  return path === "/" ? SITE_URL : new URL(path, SITE_URL).toString();
}

export const siteStructuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": organizationId,
      name: "Neurivon",
      url: `${SITE_URL}/about`,
      description:
        "Neurivon is a technology development organization. SomaBuddy is one of its educational technology projects.",
    },
    {
      "@type": "WebSite",
      "@id": websiteId,
      name: "SomaBuddy",
      url: SITE_URL,
      description:
        "SomaBuddy is an intelligent learning companion for exploring subjects and understanding ideas.",
      inLanguage: "en",
      publisher: { "@id": organizationId },
    },
  ],
};

export function createPageMetadata(page: PageSeo): Metadata {
  const pageUrl = getPageUrl(page.path);

  return {
    title: { absolute: page.title },
    description: page.description,
    alternates: { canonical: page.path },
    openGraph: {
      title: page.title,
      description: page.description,
      url: pageUrl,
      siteName: "SomaBuddy",
      type: page.openGraphType ?? "website",
    },
    twitter: {
      card: "summary",
      title: page.title,
      description: page.description,
    },
    ...(page.index === false
      ? { robots: { index: false, follow: true } }
      : {}),
  };
}

export function createPageStructuredData(
  page: PageSeo,
  options: PageSchemaOptions = {},
) {
  const pageUrl = getPageUrl(page.path);

  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${pageUrl}#webpage`,
        url: pageUrl,
        name: page.title,
        description: page.description,
        isPartOf: { "@id": websiteId },
        publisher: { "@id": organizationId },
        ...(options.mainEntity ? { mainEntity: options.mainEntity } : {}),
      },
      ...(options.entities ?? []),
    ],
  };
}
