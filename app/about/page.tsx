import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "About",
  description: "Learn about SomaBuddy and the Neurivon organization behind it.",
};

export default function AboutPage() {
  return (
    <PageShell>
      <PageIntro eyebrow="ABOUT SOMABUDDY & NEURIVON" title={<>Learning opens doors.<br /><em>Let&apos;s open more.</em></>} description="SomaBuddy is an educational technology project built around a simple idea: understanding should feel more accessible to everyone." />
      <section className="container about-page-content">
        <div className="about-story">
          <div className="story-label"><span>01</span> THE PROJECT</div>
          <div><h2>A companion for your curiosity.</h2><p>SomaBuddy is an intelligent multilingual adaptive AI learning companion. It is designed to help students, professionals, and lifelong learners explore subjects, understand difficult concepts, develop skills, and make learning more accessible and enjoyable.</p><p>Whether you are working through a difficult idea or asking a question simply because it interests you, SomaBuddy gives you a place to begin a learning conversation.</p></div>
        </div>
        <div className="about-story">
          <div className="story-label"><span>02</span> THE ORGANIZATION</div>
          <div><h2>Created at Neurivon.</h2><p>Neurivon is a young technology development organization. Its developers studied at Kongoni School in South C, Nairobi, Kenya.</p><p>John Marial is one of Neurivon&apos;s developers and serves as Head of the Organization. SomaBuddy is one of Neurivon&apos;s educational technology projects.</p><Link className="text-link" href="/about/founders">Meet the SomaBuddy founders <span aria-hidden="true">↗</span></Link></div>
        </div>
        <div className="about-quote"><span>“</span><p>A good question can be the beginning of something wonderful.</p><small>THE SOMABUDDY SPIRIT</small></div>
        <div className="center-cta"><h2>Ready to find your next question?</h2><Link className="button button-primary" href="/chat">Learn with SomaBuddy <span>↗</span></Link></div>
      </section>
    </PageShell>
  );
}
