import type { Metadata } from "next";
import { JsonLd } from "@/components/json-ld";
import { ChatApp } from "@/components/chat-app";
import { createPageMetadata, createPageStructuredData } from "@/lib/seo";

const pageSeo = {
  title: "SomaBuddy AI Learning Assistant",
  description:
    "Ask SomaBuddy a question, explore a subject, and discover something new with the AI learning assistant.",
  path: "/chat",
  index: false,
};

export const metadata: Metadata = createPageMetadata(pageSeo);

export default function ChatPage() {
  return (
    <>
      <JsonLd data={createPageStructuredData(pageSeo)} />
      <ChatApp />
    </>
  );
}
