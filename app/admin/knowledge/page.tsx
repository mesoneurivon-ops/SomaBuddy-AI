import type { Metadata } from "next";
import { KnowledgeImportForm } from "@/components/knowledge-import-form";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "Knowledge imports",
  description: "Admin-only import of source documents into SomaBuddy's Dify Knowledge base.",
};

export default function KnowledgeAdminPage() {
  return (
    <PageShell>
      <PageIntro
        eyebrow="ADMINISTRATOR TOOL"
        title={<>Add learning<br /><em>knowledge sources.</em></>}
        description="Import a document into the shared Dify Knowledge base. Only people with the configured administrator token can submit sources."
      />
      <section className="container detail-section knowledge-admin-section">
        <div className="knowledge-admin-notice">
          <strong>Shared, persistent content</strong>
          <p>
            Imported files are stored and indexed by Dify for use as assistant
            context. Use only material you are authorized to share. Indexing
            happens asynchronously, and the source may not be available
            immediately. Connect this same Knowledge base to the Dify app&apos;s
            retrieval settings for the assistant to use imported sources.
          </p>
        </div>
        <KnowledgeImportForm />
      </section>
    </PageShell>
  );
}
