import type { Metadata } from "next";
import Link from "next/link";
import { PageShell } from "@/components/site-shell";
import { createPageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site-url";

const pageSeo = {
  title: "SomaBuddy Founders: John Marial and Tajudin | Neurivon",
  description:
    "Meet John Marial and Tajudin, the founders of SomaBuddy, Neurivon's educational technology project.",
  path: "/about/founders",
  openGraphType: "article" as const,
};

export const metadata: Metadata = createPageMetadata(pageSeo);

const founderPageUrl = new URL(pageSeo.path, SITE_URL).toString();

export default function FoundersPage() {
  return (
    <PageShell
      pageSeo={pageSeo}
      schema={{
        mainEntity: {
          "@type": "ItemList",
          name: "SomaBuddy founders",
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              item: { "@id": `${founderPageUrl}#john-marial` },
            },
            {
              "@type": "ListItem",
              position: 2,
              item: { "@id": `${founderPageUrl}#tajudin` },
            },
          ],
        },
        entities: [
          {
            "@type": "Person",
            "@id": `${founderPageUrl}#john-marial`,
            name: "John Marial",
            jobTitle: ["Co-founder of SomaBuddy", "Head of Neurivon"],
          },
          {
            "@type": "Person",
            "@id": `${founderPageUrl}#tajudin`,
            name: "Tajudin",
            jobTitle: "Co-founder of SomaBuddy",
          },
        ],
      }}
    >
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
          <Link href="/features">Explore SomaBuddy learning features</Link>
        </nav>
      </section>
    </PageShell>
  );
}
