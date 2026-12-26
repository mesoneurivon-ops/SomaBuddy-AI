import Link from "next/link";
import { PageShell } from "@/components/site-shell";
import { createPageMetadata } from "@/lib/seo";

const pageSeo = {
  title: "SomaBuddy | AI Learning Companion",
  description:
    "Explore subjects, understand big ideas, and keep learning with SomaBuddy, an intelligent learning companion by Neurivon.",
  path: "/",
};

export const metadata = createPageMetadata(pageSeo);

const featureCards = [
  {
    number: "01",
    title: "Understand, not just memorize",
    text: "Explore a topic through clear explanations that help ideas click and connect.",
    icon: "◉",
  },
  {
    number: "02",
    title: "Learn in your language",
    text: "Ask questions in the language that feels natural to you and keep learning.",
    icon: "文",
  },
  {
    number: "03",
    title: "Follow your curiosity",
    text: "Move from a quick question to a deeper subject exploration at your own pace.",
    icon: "↗",
  },
];

const learningAreas = [
  ["Science", "Explore how the world works"],
  ["Mathematics", "Make sense of the patterns"],
  ["Languages", "Build confidence with words"],
  ["Technology", "Understand the tools shaping tomorrow"],
];

function ProductPreview() {
  return (
    <div className="preview-window" aria-label="Illustration of the SomaBuddy chat">
      <div className="preview-topbar">
        <span className="window-dots"><i /><i /><i /></span>
        <span>somabuddy / learning space</span>
        <span className="preview-live"><i /> Ready to learn</span>
      </div>
      <div className="preview-body">
        <div className="preview-sidebar">
          <div className="preview-sidebar-logo">◉ <span>SomaBuddy</span></div>
          <div className="preview-new">＋ <span>New conversation</span></div>
          <div className="preview-sidebar-note">YOUR LEARNING SPACE</div>
          <div className="preview-empty">Your conversations will appear here.</div>
          <div className="preview-sidebar-bottom">◌ <span>Learning, your way</span></div>
        </div>
        <div className="preview-chat">
          <div className="preview-date">A NEW CURIOSITY</div>
          <div className="preview-bubble user-bubble">Why is the sky blue?</div>
          <div className="preview-answer">
            <span className="answer-icon">◉</span>
            <div>
              <strong>Great question.</strong>
              <p>
                Sunlight looks white, but it contains all the colours of the
                rainbow. As it travels through our atmosphere, tiny air
                molecules scatter blue light more than the other colours —
                so blue light reaches your eyes from every direction.
              </p>
              <div className="preview-followup">Want to explore how sunsets are different? <span>↗</span></div>
            </div>
          </div>
          <div className="preview-input">
            <span>Ask anything you&apos;re curious about...</span><b>↑</b>
          </div>
        </div>
      </div>
      <div className="preview-caption"><span>01</span> A learning companion that meets your curiosity.</div>
    </div>
  );
}

export default function Home() {
  return (
    <PageShell pageSeo={pageSeo}>
      <section className="hero">
        <div className="container hero-grid">
          <div className="hero-copy">
            <span className="eyebrow"><span className="eyebrow-dot" /> YOUR CURIOSITY, IN GOOD COMPANY</span>
            <h1>Learning feels different when it <em>clicks.</em></h1>
            <p className="hero-description">
              Meet SomaBuddy — your intelligent learning companion for
              exploring subjects, understanding big ideas, and finding your
              next thing to learn.
            </p>
            <div className="hero-actions">
              <Link className="button button-primary" href="/chat">Start learning <span aria-hidden="true">↗</span></Link>
              <Link className="button button-outline" href="/features">Explore features</Link>
            </div>
            <div className="hero-note"><span className="note-avatars">S <i>✳</i></span> A little more understanding, every day.</div>
          </div>
          <div className="hero-art">
            <div className="art-glow" />
            <div className="art-orbit orbit-one" />
            <div className="art-orbit orbit-two" />
            <div className="art-spark spark-one">✳</div>
            <div className="art-spark spark-two">✦</div>
            <div className="buddy-illustration">
              <svg viewBox="0 0 320 320" role="img" aria-label="SomaBuddy's friendly learning companion mark">
                <defs>
                  <linearGradient id="buddyFill" x1="54" y1="42" x2="263" y2="280" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#A6D8FF" />
                    <stop offset="1" stopColor="#6678DF" />
                  </linearGradient>
                  <filter id="buddyShadow" x="28" y="35" width="270" height="270" filterUnits="userSpaceOnUse">
                    <feGaussianBlur stdDeviation="9" />
                  </filter>
                </defs>
                <ellipse cx="163" cy="260" rx="91" ry="17" fill="#5365C9" opacity=".18" filter="url(#buddyShadow)" />
                <path d="M160 35c-65 0-111 46-111 107 0 34 15 62 40 81v49l49-20c7 2 15 3 22 3 65 0 111-46 111-107S225 35 160 35Z" fill="url(#buddyFill)" />
                <path d="M105 150c11-18 22-18 33 0s22 18 33 0 22-18 33 0" stroke="white" strokeWidth="11" strokeLinecap="round" fill="none" />
                <circle cx="117" cy="106" r="10" fill="white" />
                <circle cx="203" cy="106" r="10" fill="white" />
                <path d="m254 68 7 15 16 2-12 11 3 16-14-8-14 8 3-16-12-11 16-2 7-15Z" fill="#D6E6FF" />
                <circle cx="64" cy="103" r="8" fill="#B6A9FF" />
              </svg>
            </div>
            <div className="floating-card card-language"><span>文</span><div><strong>Many languages</strong><small>One curious mind</small></div></div>
            <div className="floating-card card-spark"><span>✦</span><div><strong>Ideas that click</strong><small>At your own pace</small></div></div>
            <div className="art-label">A companion for every curious mind.</div>
          </div>
        </div>
        <div className="hero-bottom container">
          <span>BUILT FOR THE WAY YOU LEARN</span>
          <div><i /> Curious minds <i /> Every subject <i /> More understanding</div>
        </div>
      </section>

      <section className="product-preview-section">
        <div className="container">
          <div className="preview-section-heading">
            <span className="eyebrow">A GLIMPSE INTO YOUR LEARNING SPACE</span>
            <p>A calm place to ask, explore, and keep going.</p>
          </div>
          <ProductPreview />
        </div>
      </section>

      <section className="section features-section" id="features">
        <div className="container">
          <div className="section-heading">
            <div><span className="eyebrow">A BETTER WAY TO WONDER</span><h2>Make room for <em>aha.</em></h2></div>
            <p>Learning isn&apos;t one-size-fits-all. SomaBuddy helps make the next idea easier to reach.</p>
          </div>
          <div className="feature-grid">
            {featureCards.map((item) => (
              <article className="feature-card" key={item.number}>
                <div className="feature-card-top"><span className="feature-icon">{item.icon}</span><span>{item.number}</span></div>
                <h3>{item.title}</h3><p>{item.text}</p><span className="feature-arrow">↗</span>
              </article>
            ))}
          </div>
          <div className="section-link-row"><span>Thoughtful tools for lifelong learners.</span><Link href="/features">Get to know the features <span>↗</span></Link></div>
        </div>
      </section>

      <section className="section how-section">
        <div className="container how-grid">
          <div className="how-copy"><span className="eyebrow">SIMPLE BY DESIGN</span><h2>Start with a question.<br /><em>See where it takes you.</em></h2><p>No complicated setup. Just bring your curiosity, ask what you&apos;d like to understand, and keep the conversation going.</p><Link className="text-link" href="/chat">Meet your learning companion <span>↗</span></Link></div>
          <div className="steps">
            <div className="step"><span>01</span><div><h3>Ask what&apos;s on your mind</h3><p>Big question or small detail — every good learning journey starts somewhere.</p></div></div>
            <div className="step"><span>02</span><div><h3>Explore a clear explanation</h3><p>Work through a tricky idea in a more approachable, conversational way.</p></div></div>
            <div className="step"><span>03</span><div><h3>Follow the next question</h3><p>Go deeper, make a connection, or discover a subject you hadn&apos;t considered.</p></div></div>
          </div>
        </div>
      </section>

      <section className="section areas-section">
        <div className="container">
          <div className="section-heading"><div><span className="eyebrow">A WORLD OF THINGS TO LEARN</span><h2>Curiosity doesn&apos;t stay <em>in one lane.</em></h2></div><p>From familiar foundations to brand-new interests, your next question can take you anywhere.</p></div>
          <div className="areas-grid">{learningAreas.map(([name, text], index) => <div className="area-card" key={name}><span className={`area-number area-${index + 1}`}>0{index + 1}</span><h3>{name}</h3><p>{text}</p><span aria-hidden="true" className="area-arrow">↗</span></div>)}</div>
        </div>
      </section>

      <section className="language-band">
        <div className="container language-grid">
          <div><span className="eyebrow eyebrow-light">LEARNING SHOULD FEEL CLOSE TO HOME</span><h2>Your language.<br /><em>Your way of learning.</em></h2><p>Ask in the language that feels most natural. SomaBuddy is designed for multilingual learning, helping make knowledge more accessible across language barriers.</p><Link className="button button-light" href="/chat">Start a conversation <span>↗</span></Link></div>
          <div className="language-art" aria-hidden="true"><div className="language-ring ring-outer" /><div className="language-ring ring-inner" /><span className="language-symbol symbol-main">あ</span><span className="language-symbol symbol-one">A</span><span className="language-symbol symbol-two">ع</span><span className="language-symbol symbol-three">文</span><span className="language-symbol symbol-four">ñ</span><span className="language-caption">Many ways to say<br /><b>“I understand.”</b></span></div>
        </div>
      </section>

      <section className="section about-band">
        <div className="container about-grid"><div className="about-monogram">N<span>×</span>S<div>BUILT WITH CURIOSITY</div></div><div className="about-copy"><span className="eyebrow">A NEURIVON PROJECT</span><h2>Made by curious people,<br />for curious <em>people.</em></h2><p>SomaBuddy is an educational technology project from Neurivon, a young technology development organization whose developers studied at Kongoni School in South C, Nairobi, Kenya.</p><Link className="text-link" href="/about">More about Neurivon <span>↗</span></Link><br /><Link className="text-link" href="/about/founders">Meet SomaBuddy&apos;s founders <span>↗</span></Link></div></div>
      </section>

      <section className="closing-cta"><div className="container closing-inner"><span className="eyebrow">YOUR NEXT BIG “OH!” IS OUT THERE</span><h2>So, what are you<br /><em>curious about?</em></h2><Link className="button button-light" href="/chat">Start learning with SomaBuddy <span>↗</span></Link><span className="closing-spark" aria-hidden="true">✳</span></div></section>
    </PageShell>
  );
}
