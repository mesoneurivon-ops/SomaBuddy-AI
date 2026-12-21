import type { Metadata } from "next";
import { ChatApp } from "@/components/chat-app";

export const metadata: Metadata = {
  title: "Learning assistant",
  description: "Ask SomaBuddy a question and explore something new.",
};

export default function ChatPage() {
  return <ChatApp />;
}
