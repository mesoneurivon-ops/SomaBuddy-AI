import type { Subject } from "./subjects";

type WelcomeContent = {
  description: string;
  suggestions: readonly [string, string, string];
};

const SUBJECT_CONTENT: Record<Subject, WelcomeContent> = {
  Mathematics: {
    description:
      "Explore mathematical ideas, solve problems, and build your understanding step by step.",
    suggestions: [
      "Explain algebra step by step.",
      "How do fractions work?",
      "Give me a geometry challenge.",
    ],
  },
  Physics: {
    description:
      "Explore the laws of nature, understand energy and motion, and discover how the universe works.",
    suggestions: [
      "Explain Newton's laws.",
      "What is electrical current?",
      "How does gravity work?",
    ],
  },
  Chemistry: {
    description:
      "Explore atoms and reactions, understand how substances interact, and discover the chemistry of everyday life.",
    suggestions: [
      "How do atoms form chemical bonds?",
      "Explain acids and bases.",
      "What happens during a chemical reaction?",
    ],
  },
  Biology: {
    description:
      "Discover living organisms, understand life processes, and explore the natural world.",
    suggestions: [
      "Explain photosynthesis.",
      "What is cell division?",
      "How does the human digestive system work?",
    ],
  },
  English: {
    description:
      "Build confidence in reading and writing, explore literature, and express your ideas clearly.",
    suggestions: [
      "How can I write a stronger introduction?",
      "Explain the difference between metaphor and simile.",
      "Help me analyze a poem.",
    ],
  },
  Kiswahili: {
    description:
      "Grow your Kiswahili vocabulary, understand grammar, and practice communicating with confidence.",
    suggestions: [
      "How do I greet someone in Kiswahili?",
      "Explain the difference between 'ni' and 'si'.",
      "Give me practice with common Kiswahili verbs.",
    ],
  },
  "Computer Science": {
    description:
      "Explore computing concepts, understand how software works, and build problem-solving skills.",
    suggestions: [
      "Explain how binary numbers work.",
      "What is an algorithm?",
      "Give me a beginner coding challenge.",
    ],
  },
  History: {
    description:
      "Explore the people, events, and ideas that shaped societies and our world.",
    suggestions: [
      "What caused the First World War?",
      "How did ancient civilizations trade?",
      "Explain the causes of the French Revolution.",
    ],
  },
  Geography: {
    description:
      "Discover how landscapes, people, and environments shape the places we live.",
    suggestions: [
      "Why do earthquakes happen?",
      "How do ocean currents affect climate?",
      "Explain how maps use scale.",
    ],
  },
  Philosophy: {
    description:
      "Explore big questions about knowledge, ethics, and what it means to live well.",
    suggestions: [
      "What is the difference between knowledge and belief?",
      "Explain Plato's cave allegory.",
      "Can you give me a thought experiment?",
    ],
  },
  Languages: {
    description:
      "Build language skills through vocabulary, grammar, and practical conversation.",
    suggestions: [
      "How can I build vocabulary in a new language?",
      "Explain verb conjugation with examples.",
      "Give me a short language practice exercise.",
    ],
  },
  Business: {
    description:
      "Understand how businesses work, make decisions, and create value for customers.",
    suggestions: [
      "How does supply and demand affect prices?",
      "What is a business model?",
      "Explain profit and loss simply.",
    ],
  },
  "Business Studies": {
    description:
      "Explore business functions, markets, and the decisions that help organizations succeed.",
    suggestions: [
      "What are the main functions of a business?",
      "Explain revenue, costs, and profit.",
      "How do businesses choose a target market?",
    ],
  },
  Engineering: {
    description:
      "Discover how engineers solve practical problems by designing, testing, and improving ideas.",
    suggestions: [
      "How does a bridge distribute weight?",
      "Explain the engineering design process.",
      "Give me a simple engineering challenge.",
    ],
  },
  Arts: {
    description:
      "Explore creative techniques, understand visual ideas, and develop your artistic eye.",
    suggestions: [
      "How do colors influence a painting?",
      "What makes a composition feel balanced?",
      "Explain one-point perspective.",
    ],
  },
  "Other subjects": {
    description:
      "Explore any subject that interests you, break down challenging ideas, and learn through clear examples.",
    suggestions: [
      "Help me understand a topic I'm studying.",
      "Can you explain a difficult idea step by step?",
      "Give me a practice question for my subject.",
    ],
  },
};

const ANYTHING_CONTENT: WelcomeContent = {
  description:
    "Follow your curiosity, ask questions, and discover something interesting at your own pace.",
  suggestions: [
    "Explain a fascinating idea from science.",
    "Help me understand a topic I choose.",
    "Give me a question to spark my curiosity.",
  ],
};

export function getWelcomeContent(subject: Subject | null) {
  const content = subject ? SUBJECT_CONTENT[subject] : ANYTHING_CONTENT;
  return {
    heading: subject
      ? `Ready to explore ${subject}?`
      : "Ready to explore something new?",
    ...content,
  };
}
