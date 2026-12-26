import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";
import { JsonLd } from "@/components/json-ld";
import { siteStructuredData } from "@/lib/seo";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SomaBuddy | AI Learning Companion",
    template: "%s | SomaBuddy",
  },
  description:
    "Explore subjects, understand big ideas, and keep learning with SomaBuddy, an intelligent learning companion by Neurivon.",
  verification: {
    google: "HaCh2fR5D0EEuG8YetbCyQH1HEDFJg6xDlAWAeqRrhQ",
  },
  openGraph: {
    title: "SomaBuddy | AI Learning Companion",
    description:
      "Explore subjects, understand big ideas, and keep learning with SomaBuddy, an intelligent learning companion by Neurivon.",
    siteName: "SomaBuddy",
    type: "website",
    url: SITE_URL,
  },
  twitter: {
    card: "summary",
    title: "SomaBuddy | AI Learning Companion",
    description:
      "Explore subjects, understand big ideas, and keep learning with SomaBuddy, an intelligent learning companion by Neurivon.",
  },
};

export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>
        <JsonLd data={siteStructuredData} />
        {children}
      </body>
    </html>
  );
}
