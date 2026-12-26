import type { Metadata } from "next";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";
import { createPageMetadata } from "@/lib/seo";

const pageSeo = {
  title: "SomaBuddy Terms of Use",
  description:
    "Review the terms, intended use, and current limitations of the SomaBuddy learning assistant and website.",
  path: "/terms",
};

export const metadata: Metadata = createPageMetadata(pageSeo);

export default function TermsPage() {
  return (
    <PageShell pageSeo={pageSeo}>
      <PageIntro
        eyebrow="A FEW GROUND RULES"
        title={<>Learn freely.<br /><em>Use thoughtfully.</em></>}
        description="These terms explain the current learning service and its limitations."
      />
      <article className="container legal-content">
        <div className="legal-updated">Last updated: December 21, 2026</div>

        <section>
          <h2>1. Intended learners and supervision</h2>
          <p>
            SomaBuddy is intended for learners aged 8 and older, including
            children under 13. Parents, guardians, and educators should
            provide appropriate guidance. The current website has no age
            verification or parental or guardian consent flow. Required
            child-safety and consent safeguards have not been verified for
            every intended country and must be addressed before public launch
            to children.
          </p>
        </section>

        <section>
          <h2>2. Educational limitations</h2>
          <p>
            SomaBuddy is an AI-powered learning aid. Responses can be
            incomplete, inaccurate, or out of date and are not a substitute
            for a teacher&apos;s judgment, authoritative sources, or qualified
            professional advice. Verify important information. Do not rely on
            the assistant for emergency, medical, legal, financial, or other
            high-stakes decisions.
          </p>
        </section>

        <section>
          <h2>3. Your submissions</h2>
          <p>
            You are responsible for the information you submit. Messages and
            attached images, documents, or supported audio recordings are sent
            to Dify and may be processed by its configured AI providers and
            tools. Audio may be transcribed, and assistant text may be sent
            for speech synthesis. Administrators can add shared Knowledge
            documents that are stored by Dify. Do not submit passwords,
            financial details, or sensitive personal information, or
            information about another person without permission.
          </p>
        </section>

        <section>
          <h2>4. Local conversations and quotas</h2>
          <p>
            Conversation history is stored in this browser and is not
            synchronized across devices. Deleting a conversation in SomaBuddy
            removes its local copy only; it does not delete information from
            Dify or its providers. Usage limits may apply to messages and
            file and audio processing to protect service availability.
          </p>
        </section>

        <section>
          <h2>5. Responsible use and availability</h2>
          <p>
            Use SomaBuddy for lawful learning. Do not disrupt the service,
            attempt unauthorized access, or use it to violate another
            person&apos;s rights. The assistant depends on Dify and its
            configured providers and may be unavailable or change. No
            uninterrupted access is promised.
          </p>
        </section>

        <section>
          <h2>6. Contact</h2>
          <p>
            Questions about these terms can be sent to{" "}
            <a href="mailto:neurivon.ai@gmail.com">neurivon.ai@gmail.com</a>.
          </p>
        </section>
      </article>
    </PageShell>
  );
}
