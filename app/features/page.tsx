import type { Metadata } from "next";
import Link from "next/link";
import { PageIntro } from "@/components/page-intro";
import { PageShell } from "@/components/site-shell";

export const metadata: Metadata = {
  title: "Features",
  description: "Explore the learning features SomaBuddy offers today.",
};

const features = [
  ["01", "Multilingual learning", "Ask questions in the language that works best for you. SomaBuddy is designed to make learning more accessible across languages; available language quality depends on the AI model."],
  ["02", "Adaptive explanations", "Ask for another explanation, a simpler starting point, or more depth. The assistant can respond to the direction you give it in the conversation."],
  ["03", "Subject exploration", "Explore questions across learning areas, connect related ideas, and follow your curiosity in an open-ended chat."],
  ["04", "Quizzes and revision", "Ask the assistant to quiz you or help review a topic in the conversation. Dedicated saved quizzes and revision tracking are not currently provided."],
  ["05", "Learning assistance", "Get conversational help understanding ideas and working through questions. Responses are AI-generated and should be checked when accuracy matters."],
  ["06", "Document-based learning", "The website does not currently upload or attach documents to chat. Document-based features depend on the configured Dify application and are not offered in this interface."],
];

export default function FeaturesPage() {
  return (
    <PageShell>
      <PageIntro eyebrow="WHAT SOMABUDDY CAN DO" title={<>A little help for<br /><em>a lot of learning.</em></>} description="A thoughtful learning companion for questions, explanations, and exploring the ideas that catch your attention." />
      <section className="container detail-section">
        <div className="detail-grid">{features.map(([number, title, text]) => <article className="detail-card" key={number}><span className="detail-number">{number}</span><div><h2>{title}</h2><p>{text}</p></div><span className="detail-mark">↗</span></article>)}</div>
        <div className="note-panel"><span className="note-panel-icon">i</span><p>Conversation messages and titles can be saved locally in the same browser. SomaBuddy does not include user accounts, cross-device synchronization, or saved learning progress.</p></div>
        <div className="center-cta"><h2>Curiosity looks good on you.</h2><Link className="button button-primary" href="/chat">Try the learning assistant <span>↗</span></Link></div>
      </section>
    </PageShell>
  );
}
