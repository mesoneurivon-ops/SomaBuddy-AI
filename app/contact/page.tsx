import type { Metadata } from "next";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";
import { createPageMetadata } from "@/lib/seo";

const pageSeo = {
  title: "Contact Neurivon | SomaBuddy",
  description:
    "Contact Neurivon by email with questions, feedback, or privacy enquiries about SomaBuddy.",
  path: "/contact",
};

export const metadata: Metadata = createPageMetadata(pageSeo);

export default function ContactPage() {
  return (
    <PageShell pageSeo={pageSeo}>
      <PageIntro eyebrow="SAY HELLO TO NEURIVON" title={<>Have a question?<br /><em>We&apos;re listening.</em></>} description="We welcome questions about SomaBuddy, the learning assistant, or Neurivon." />
      <section className="container contact-content">
        <div className="contact-card"><span className="contact-icon">✉</span><span className="eyebrow">EMAIL</span><h2>Get in touch</h2><p>For general enquiries, product feedback, or privacy questions, email Neurivon:</p><a className="contact-email" href="mailto:neurivon.ai@gmail.com">neurivon.ai@gmail.com</a></div>
        <div className="contact-note"><span>✳</span><div><h3>A note about this page</h3><p>There is no contact form because this website does not currently have a secure form-processing backend or email integration. Your message will not be collected through this page.</p></div></div>
      </section>
    </PageShell>
  );
}
