import Link from "next/link";
import { Brand } from "@/components/brand";
import { JsonLd } from "@/components/json-ld";
import { createPageStructuredData } from "@/lib/seo";
import type { PageSchemaOptions, PageSeo } from "@/lib/seo";

const links = [
  { href: "/features", label: "Features" },
  { href: "/about", label: "About" },
  { href: "/contact", label: "Contact" },
];

export function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Brand />
        <nav className="main-nav" aria-label="Main navigation">
          {links.map((link) => (
            <Link href={link.href} key={link.href}>
              {link.label}
            </Link>
          ))}
        </nav>
        <Link className="button button-small button-dark header-cta" href="/chat">
          Start learning <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </header>
  );
}

export function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-main">
        <div className="footer-brand">
          <Brand light />
          <p>Learn anything. Understand everything. Grow every day.</p>
        </div>
        <div className="footer-links">
          <div>
            <span className="footer-label">Explore</span>
            <Link href="/features">Features</Link>
            <Link href="/chat">Learning assistant</Link>
            <Link href="/about">About Neurivon</Link>
            <Link href="/about/founders">SomaBuddy founders</Link>
          </div>
          <div>
            <span className="footer-label">Information</span>
            <Link href="/privacy">Privacy</Link>
            <Link href="/terms">Terms</Link>
            <Link href="/contact">Contact</Link>
          </div>
        </div>
      </div>
      <div className="container footer-bottom">
        <span>© {new Date().getFullYear()} Neurivon. Made for curious minds.</span>
        <span>SomaBuddy is an educational technology project by Neurivon.</span>
      </div>
    </footer>
  );
}

export function PageShell({
  children,
  pageSeo,
  schema,
}: Readonly<{
  children: React.ReactNode;
  pageSeo?: PageSeo;
  schema?: PageSchemaOptions;
}>) {
  return (
    <>
      {pageSeo && (
        <JsonLd data={createPageStructuredData(pageSeo, schema)} />
      )}
      <Header />
      <main>{children}</main>
      <Footer />
    </>
  );
}
