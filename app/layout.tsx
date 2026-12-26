import type { Metadata } from "next";
import { SITE_URL } from "@/lib/site-url";
import "katex/dist/katex.min.css";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "SomaBuddy | Learn Anything. Understand Everything.",
    template: "%s | SomaBuddy",
  },
  description:
    "Meet SomaBuddy, your intelligent multilingual learning companion by Neurivon. Explore subjects, understand complex ideas, and grow every day.",
  verification: {
    google: "HaCh2fR5D0EEuG8YetbCyQH1HEDFJg6xDlAWAeqRrhQ",
  },
  openGraph: {
    title: "SomaBuddy — a little more understanding, every day",
    description:
      "An intelligent multilingual learning companion made to make learning feel more human.",
    siteName: "SomaBuddy",
    type: "website",
  },
};

export const dynamic = "force-dynamic";

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
