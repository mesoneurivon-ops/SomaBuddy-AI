import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";
import { createPageMetadata } from "@/lib/seo";

const pageSeo = {
  title: "SomaBuddy Learning Features",
  description:
    "Explore SomaBuddy's learning features, including multilingual questions, adaptive explanations, subject exploration, and file-based learning.",
  path: "/features",
};

export const metadata: Metadata = createPageMetadata(pageSeo);

const features = [
  ["01", "Multilingual learning", "Ask questions in the language that works best for you. SomaBuddy is designed to make learning more accessible across languages; available language quality depends on the AI model."],
  ["02", "Adaptive explanations", "Ask for another explanation, a simpler starting point, or more depth. The assistant can respond to the direction you give it in the conversation."],
  ["03", "Subject exploration", "Explore questions across learning areas, connect related ideas, and follow your curiosity in an open-ended chat."],
  ["04", "Quizzes and revision", "Ask the assistant to quiz you or help review a topic in the conversation. Dedicated saved quizzes and revision tracking are not currently provided."],
  ["05", "Learning assistance", "Get conversational help understanding ideas and working through questions. Responses are AI-generated and should be checked when accuracy matters."],
  ["06", "Learn from files and photos", "Attach supported documents or images to ask questions about their contents. Chat attachments are limited to 10 MB per file and are processed by the connected Dify application."],
  ["07", "Audio learning", "When audio tools are enabled in Dify, transcribe supported recordings into a message draft or listen to an assistant reply with text-to-speech."],
  ["08", "Connected learning tools", "The chat's Tools & capabilities panel lists the enabled Google Search, Google Image Search, and time tools. Dify decides when to use them while responding."],
  ["09", "Shared Knowledge sources", "Administrators can import supported documents into the connected Dify Knowledge base. Imported sources are shared context and are stored by Dify."],
];

export default function FeaturesPage() {
  return (
    <PageShell pageSeo={pageSeo}>
      <PageIntro eyebrow="WHAT SOMABUDDY CAN DO" title={<>A little help for<br /><em>a lot of learning.</em></>} description="A thoughtful learning companion for questions, explanations, and exploring the ideas that catch your attention." />
      <section className="container detail-section">
        <div className="detail-grid">{features.map(([number, title, text]) => <article className="detail-card" key={number}><span className="detail-number">{number}</span><div><h2>{title}</h2><p>{text}</p></div><span className="detail-mark">↗</span></article>)}</div>
        <div className="note-panel"><span className="note-panel-icon">i</span><p>Conversation messages and titles can be saved locally in the same browser. SomaBuddy does not include user accounts, cross-device synchronization, or saved learning progress. File, audio, and Knowledge features depend on server configuration and Dify being available.</p></div>
        <nav className="founders-related" aria-label="Related information">
          <Link href="/">Visit the SomaBuddy homepage</Link>
          <Link href="/about">Learn about Neurivon and SomaBuddy</Link>
          <Link href="/about/founders">Meet the SomaBuddy founders</Link>
        </nav>
        <div className="center-cta"><h2>Curiosity looks good on you.</h2><Link className="button button-primary" href="/chat">Try the learning assistant <span>↗</span></Link></div>
      </section>
    </PageShell>
  );
}
