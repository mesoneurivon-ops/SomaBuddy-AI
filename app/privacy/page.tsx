import type { Metadata } from "next";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";
import { createPageMetadata } from "@/lib/seo";

const pageSeo = {
  title: "SomaBuddy Privacy Policy",
  description:
    "Read how SomaBuddy handles chat messages, uploaded files, browser storage, and AI processing.",
  path: "/privacy",
};

export const metadata: Metadata = createPageMetadata(pageSeo);

export default function PrivacyPage() {
  return (
    <PageShell pageSeo={pageSeo}>
      <PageIntro
        eyebrow="YOUR INFORMATION, EXPLAINED"
        title={<>A clear view of<br /><em>your privacy.</em></>}
        description="This notice explains what information is handled by SomaBuddy and what remains to be verified before public launch."
      />
      <article className="container legal-content">
        <div className="legal-updated">Last updated: December 21, 2026</div>

        <section>
          <h2>1. Information used by the learning assistant</h2>
          <p>
            When you send a message, the website sends its text, selected
            subject, a browser-generated identifier, and any active Dify
            conversation identifier to the SomaBuddy server. The server
            forwards the message and learning context to the Dify application
            configured by Neurivon. The browser-generated identifier is used
            to continue guest conversations and apply usage limits; it is not
            an account or proof of identity.
          </p>
          <p>
            If you attach a photo, document, or supported audio recording, its
            contents are uploaded to the configured Dify service for chat
            processing or transcription. The website does not remove photo
            metadata before upload. Text selected for spoken replies is also
            sent to Dify for text-to-speech. Attachment filenames may appear
            in local conversation history; uploaded file and recording bytes
            are not stored in browser local storage. These features depend on
            Dify being configured and enabled for the relevant file or audio
            type.
          </p>
          <p>
            The chat&apos;s enabled search and time tools are provided by the
            Dify application and may process relevant parts of a request when
            Dify invokes them. Administrators may import documents through
            Knowledge settings; those source files are stored and indexed in
            the shared Dify Knowledge base, not in local browser history.
          </p>
        </section>

        <section>
          <h2>2. Browser storage and usage limits</h2>
          <p>
            Conversation titles, selected subjects, message display,
            attachment filenames, Dify conversation identifiers, and the browser
            identifier are stored in local storage on your device. They remain
            there until you delete the conversation or clear this website&apos;s
            browser storage. The website does not provide accounts,
            cross-device synchronization, or server-side chat history.
          </p>
          <p>
            To limit abuse, the server applies per-minute and daily quotas.
            When production rate limiting is configured, keyed hashes of the
            network address and browser identifier, along with short-lived
            usage counters, are stored in the configured Upstash Redis
            service. These keys expire within 24 hours. Raw message content
            and images are not stored in those quota keys.
          </p>
        </section>

        <section>
          <h2>3. Dify and AI processing</h2>
          <p>
            Dify and the AI model or other services configured for the Dify
            application process chat messages, uploaded files, and audio
            transcription and speech requests. The Dify
            application key is held by the server, not sent to your browser.
            Dify&apos;s{" "}
            <a
              href="https://dify.ai/legal/privacy-policy"
              target="_blank"
              rel="noopener noreferrer"
            >
              published privacy policy
            </a>{" "}
            says Dify does not train models itself and describes different
            provider arrangements depending on configuration. It also
            describes processing in countries where Dify or its providers
            operate, including the United States, Australia, Canada, China,
            the EEA, and the UK. This general policy does not confirm which
            providers, subprocessors, locations, or data-processing terms
            apply to this SomaBuddy deployment; Neurivon has not verified
            those settings or arrangements.
          </p>
          <p>
            Dify&apos;s{" "}
            <a
              href="https://docs.dify.ai/en/api-reference/conversations/delete-conversation"
              target="_blank"
              rel="noopener noreferrer"
            >
              API documentation
            </a>{" "}
            describes a delete-conversation operation, but SomaBuddy does not
            call it. Deleting a conversation here removes only its local
            browser copy. The retention period for this deployment, and
            whether Dify-side deletion removes uploaded files, logs, backups,
            or information held by model providers, have not been verified.
            Do not submit passwords, financial details, or sensitive personal
            information.
          </p>
        </section>

        <section>
          <h2>4. Learners under 13</h2>
          <p>
            SomaBuddy is intended for learners aged 8 and older, including
            children under 13. The current website does not have age
            verification or a parental or guardian consent flow. Neurivon has
            not verified which child-protection, parental notice, or consent
            requirements apply in each launch country. Required safeguards
            must be confirmed and implemented before public launch to children.
          </p>
          <p>
            The initial launch is intended for Kenya and other countries, with
            possible wider international availability later. Applicable
            requirements have not been verified for all of these regions. No
            compliance status or certification is claimed.
          </p>
        </section>

        <section>
          <h2>5. Privacy requests</h2>
          <p>
            You, or a parent or guardian where appropriate, may email Neurivon
            to request access to, correction of, or deletion of personal
            information. The website currently has no verified process for
            handling these requests and cannot delete records from Dify or its
            providers through the chat interface. Neurivon&apos;s handling
            process and remote deletion capabilities remain to be confirmed;
            no response time or deletion outcome is promised here.
          </p>
          <p>
            Contact: <a href="mailto:neurivon.ai@gmail.com">neurivon.ai@gmail.com</a>
          </p>
        </section>

        <section>
          <h2>6. Questions and updates</h2>
          <p>
            Questions about this notice can be sent to{" "}
            <a href="mailto:neurivon.ai@gmail.com">neurivon.ai@gmail.com</a>.
            This notice may change as the product and its providers are
            verified. Review the current notice before using the assistant.
          </p>
        </section>
      </article>
    </PageShell>
  );
}
