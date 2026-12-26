import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/site-shell";
import { SITE_URL } from "@/lib/site-url";

const title = "SomaBuddy Founders — The People Behind SomaBuddy by Neurivon";
const description =
  "Meet John Marial and Tajudin, co-founders of SomaBuddy, the educational technology project by Neurivon. Learn who founded SomaBuddy and the mission behind it.";
const pageUrl = `${SITE_URL}/about/founders`;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  keywords: [
    "SomaBuddy founders",
    "Who founded SomaBuddy?",
    "Who created SomaBuddy?",
    "SomaBuddy by Neurivon",
    "John Marial SomaBuddy",
    "Tajudin SomaBuddy",
    "SomaBuddy educational technology",
  ],
  alternates: {
    canonical: "/about/founders",
  },
  openGraph: {
    title,
    description,
    url: pageUrl,
    siteName: "SomaBuddy",
    type: "article",
  },
  twitter: {
    card: "summary",
    title,
    description,
  },
};

const structuredData = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": `${SITE_URL}/about#neurivon`,
      name: "Neurivon",
      url: `${SITE_URL}/about`,
      description:
        "Neurivon is the organization under which the SomaBuddy educational technology project is developed.",
    },
    {
      "@type": "Person",
      "@id": `${pageUrl}#john-marial`,
      name: "John Marial",
      jobTitle: "Head of Neurivon",
    },
    {
      "@type": "Person",
      "@id": `${pageUrl}#tajudin`,
      name: "Tajudin",
    },
    {
      "@type": "WebPage",
      "@id": `${pageUrl}#webpage`,
      url: pageUrl,
      name: title,
      description,
      publisher: { "@id": `${SITE_URL}/about#neurivon` },
      mainEntity: {
        "@type": "ItemList",
        name: "SomaBuddy founders",
        itemListElement: [
          { "@type": "ListItem", position: 1, item: { "@id": `${pageUrl}#john-marial` } },
          { "@type": "ListItem", position: 2, item: { "@id": `${pageUrl}#tajudin` } },
        ],
      },
    },
  ],
};

export default function FoundersPage() {
  return (
    <PageShell>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(structuredData).replace(/</g, "\\u003c"),
        }}
      />
      <section className="page-intro container">
        <span className="eyebrow">THE PEOPLE BEHIND SOMABUDDY</span>
        <h1>Meet the Founders of SomaBuddy</h1>
        <p>
          SomaBuddy is an educational technology project developed under
          Neurivon, with a mission to make learning more accessible, engaging,
          and intelligent.
        </p>
      </section>
      <section className="container founders-content">
        <h2>Who founded SomaBuddy?</h2>
        <p className="founders-lead">SomaBuddy was founded by:</p>
        <div className="founder-grid">
          <article className="founder-card">
            <span className="founder-number">01 / CO-FOUNDER</span>
            <h3>John Marial</h3>
            <p>
              John Marial is a developer and the Head of Neurivon. He
              contributes to the technology, development, and overall vision
              behind SomaBuddy.
            </p>
          </article>
          <article className="founder-card">
            <span className="founder-number">02 / CO-FOUNDER</span>
            <h3>Tajudin</h3>
            <p>
              Tajudin is a co-founder of SomaBuddy who shares the vision of
              using technology to improve how people learn and explore
              knowledge.
            </p>
          </article>
        </div>
        <p className="founders-closing">
          Together, the founders are building SomaBuddy as part of Neurivon&apos;s
          commitment to developing useful and innovative technology.
        </p>
        <nav className="founders-related" aria-label="Related information">
          <Link href="/">Visit the official SomaBuddy homepage</Link>
          <Link href="/about">Read more about SomaBuddy and Neurivon</Link>
        </nav>
      </section>
    </PageShell>
  );
}
