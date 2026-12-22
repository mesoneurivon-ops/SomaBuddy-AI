
"use client";

import Link from "next/link";
import {
  ChangeEvent,
  FormEvent,
  KeyboardEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Brand } from "@/components/brand";
import { MarkdownMessage } from "@/components/markdown-message";
import { isSubject, SUBJECTS, type Subject } from "@/lib/subjects";
import { getWelcomeContent } from "@/lib/welcome-content";

const STORAGE_KEY = "somabuddy-workspace-v1";

type Theme = "light" | "dark";
type Message = {
  id: string;
  role: "user" | "assistant";
  content: string;
  imageName?: string;
  error?: boolean;
};
type Conversation = {
  id: string;
  difyConversationId: string | null;
  title: string;
  subject: Subject | null;
  createdAt: string;
  updatedAt: string;
  messages: Message[];
};
type DifyEvent = { event?: string; data?: string };
type StoredWorkspace = {
  conversations: Conversation[];
  activeConversationId: string | null;
  selectedSubject: Subject | null;
  theme: Theme;
};
type SpeechSettings = {
  voiceURI: string;
  rate: number;
  pitch: number;
};

const EMPTY_MESSAGES: Message[] = [];
const DEFAULT_SPEECH_SETTINGS: SpeechSettings = {
  voiceURI: "",
  rate: 0.95,
  pitch: 1.2,
};
const MAX_FILE_BYTES = 10 * 1024 * 1024;
const SUPPORTED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/gif",
  "image/webp",
]);
const SUPPORTED_DOCUMENT_EXTENSIONS = new Set([
  "csv",
  "doc",
  "docx",
  "html",
  "htm",
  "md",
  "pdf",
  "pptx",
  "txt",
  "xlsx",
]);
const SUPPORTED_AUDIO_TYPES = new Set([
  "audio/amr",
  "audio/m4a",
  "audio/mp3",
  "audio/mpga",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/wave",
  "audio/x-m4a",
  "audio/x-wav",
]);
const SUPPORTED_AUDIO_EXTENSIONS = new Set(["amr", "m4a", "mp3", "mpga", "wav"]);

function newId() {
  return crypto.randomUUID();
}

function parseEvent(block: string): DifyEvent {
  const event: DifyEvent = {};
  for (const line of block.split(/\r?\n/)) {
    if (line.startsWith("event:")) event.event = line.slice(6).trim();
    if (line.startsWith("data:")) event.data = line.slice(5).trim();
  }
  return event;
}

function isMessage(value: unknown): value is Message {
  if (!value || typeof value !== "object") return false;
  const message = value as Record<string, unknown>;
  return (
    typeof message.id === "string" &&
    (message.role === "user" || message.role === "assistant") &&
    typeof message.content === "string" &&
    (message.imageName === undefined || typeof message.imageName === "string") &&
    (message.error === undefined || typeof message.error === "boolean")
  );
}

function isConversation(value: unknown): value is Conversation {
  if (!value || typeof value !== "object") return false;
  const conversation = value as Record<string, unknown>;
  return (
    typeof conversation.id === "string" &&
    (typeof conversation.difyConversationId === "string" ||
      conversation.difyConversationId === null) &&
    typeof conversation.title === "string" &&
    (conversation.subject === null || isSubject(conversation.subject)) &&
    typeof conversation.createdAt === "string" &&
    typeof conversation.updatedAt === "string" &&
    Array.isArray(conversation.messages) &&
    conversation.messages.every(isMessage)
  );
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }
  return date.toLocaleDateString([], { month: "short", day: "numeric" });
}

function conversationTitle(query: string) {
  const clean = query.replace(/\s+/g, " ").trim();
  return clean.length > 42 ? `${clean.slice(0, 39)}…` : clean;
}

function getSavedSpeechSettings(): SpeechSettings {
  if (typeof window === "undefined") return DEFAULT_SPEECH_SETTINGS;

  try {
    const saved = window.localStorage.getItem("somabuddy-voice-settings-v1");
    if (!saved) return DEFAULT_SPEECH_SETTINGS;

    const settings = JSON.parse(saved) as Partial<SpeechSettings>;
    return {
      voiceURI:
        typeof settings.voiceURI === "string" ? settings.voiceURI : "",
      rate:
        typeof settings.rate === "number" &&
        settings.rate >= 0.5 &&
        settings.rate <= 1.5
          ? settings.rate
          : DEFAULT_SPEECH_SETTINGS.rate,
      pitch:
        typeof settings.pitch === "number" &&
        settings.pitch >= 0.5 &&
        settings.pitch <= 2
          ? settings.pitch
          : DEFAULT_SPEECH_SETTINGS.pitch,
    };
  } catch {
    return DEFAULT_SPEECH_SETTINGS;
  }
}

export function ChatApp() {
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [selectedSubject, setSelectedSubject] = useState<Subject | null>(null);
  const [input, setInput] = useState("");
  const [selectedAttachment, setSelectedAttachment] = useState<File | null>(null);
  const [attachmentError, setAttachmentError] = useState("");
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [userId, setUserId] = useState("");
  const [theme, setTheme] = useState<Theme>("light");
  const [isLoading, setIsLoading] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState("");
  const [storageNotice, setStorageNotice] = useState("");
  const [hydrated, setHydrated] = useState(false);
  const [speakingMessageId, setSpeakingMessageId] = useState<string | null>(null);
  const [speechError, setSpeechError] = useState("");
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [speechSettings, setSpeechSettings] = useState(getSavedSpeechSettings);
  const { voiceURI: selectedVoiceURI, rate: speechRate, pitch: speechPitch } =
    speechSettings;

  const scrollRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const documentInputRef = useRef<HTMLInputElement>(null);
  const audioInputRef = useRef<HTMLInputElement>(null);
  const renameRef = useRef<HTMLInputElement>(null);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const handleAttachmentSelection = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
    const isImage = SUPPORTED_IMAGE_TYPES.has(file.type.toLowerCase());
    const isDocument = SUPPORTED_DOCUMENT_EXTENSIONS.has(extension);

    if (!isImage && !isDocument) {
      setAttachmentError(
        "Choose a JPEG, PNG, GIF, WebP image or a supported document.",
      );
      return;
    }

    if (!file.size || file.size > MAX_FILE_BYTES) {
      setAttachmentError("Choose a file that is 10 MB or smaller.");
      return;
    }

    setAttachmentError("");
    setSelectedAttachment(file);
  };

  const handleAudioSelection = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;

    if (!userId) {
      setAttachmentError("The chat is still getting ready. Please try again in a moment.");
      return;
    }

    const extension = file.name.split(".").pop()?.toLowerCase() ?? "";

    if (
      !SUPPORTED_AUDIO_EXTENSIONS.has(extension) ||
      (file.type && !SUPPORTED_AUDIO_TYPES.has(file.type.toLowerCase()))
    ) {
      setAttachmentError("Use an MP3, M4A, WAV, AMR, or MPGA audio file.");
      return;
    }

    if (!file.size || file.size > MAX_FILE_BYTES) {
      setAttachmentError("Choose an audio file that is 10 MB or smaller.");
      return;
    }

    setAttachmentError("");
    setIsTranscribing(true);

    try {
      const formData = new FormData();
      formData.set("action", "transcribe");
      formData.set("user", userId);
      formData.set("file", file, file.name);

      const response = await fetch("/api/audio", {
        method: "POST",
        body: formData,
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as
          | { error?: string }
          | null;
        throw new Error(
          payload?.error || "Audio transcription failed. Please try again.",
        );
      }

      const result = (await response.json()) as { text?: unknown };

      if (typeof result.text !== "string" || !result.text.trim()) {
        throw new Error("No speech was recognized. Try another recording.");
      }

      const draft = input.trim();
      const nextInput = draft
        ? `${draft}\n${result.text.trim()}`
        : result.text.trim();

      if (nextInput.length > 10_000) {
        throw new Error(
          "The transcript and draft exceed the 10,000 character message limit.",
        );
      }

      setInput(nextInput);
      textareaRef.current?.focus();
    } catch (error) {
      setAttachmentError(
        error instanceof Error
          ? error.message
          : "Audio transcription failed. Please try again.",
      );
    } finally {
      setIsTranscribing(false);
    }
  };

  useEffect(() => {
    if (!("speechSynthesis" in window)) return;

    const updateVoices = () => {
      setAvailableVoices(window.speechSynthesis.getVoices());
    };

    updateVoices();
    window.speechSynthesis.addEventListener("voiceschanged", updateVoices);

    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", updateVoices);
    };
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(
        "somabuddy-voice-settings-v1",
        JSON.stringify(speechSettings),
      );
    } catch {
      // Voice preferences can still be changed for the current session.
    }
  }, [speechSettings]);

  // Free browser-native speech. No Dify TTS request or API credits required.
  const requestSpokenReply = (message: Message) => {
    if (
      typeof window === "undefined" ||
      !("speechSynthesis" in window) ||
      typeof SpeechSynthesisUtterance === "undefined"
    ) {
      setSpeechError("Speech playback is not supported in this browser.");
      return;
    }

    // Remove emoji characters before speaking, without changing the chat message.
    const spokenText = message.content
      .replace(
        /(?:\p{Extended_Pictographic}|\p{Regional_Indicator}|\u20E3|\uFE0F|\u200D|\p{Emoji_Modifier})/gu,
        "",
      )
      // Join letter-by-letter spellings such as "N.V.I.D.I.A." into "NVIDIA"
      // so the browser voice reads the word naturally.
      .replace(/\b(?:[A-Za-z]\s*\.\s*){2,}[A-Za-z]\.?/g, (match) =>
        match.replace(/\s*\.\s*/g, ""),
      )
      .replace(/\s+/g, " ")
      .trim();

    if (!spokenText) {
      setSpeechError("There is no readable text in this response.");
      return;
    }

    window.speechSynthesis.cancel();
    utteranceRef.current = null;

    setSpeakingMessageId(null);
    setSpeechError("");

    const utterance = new SpeechSynthesisUtterance(spokenText);
    const selectedVoice = availableVoices.find(
      (voice) => voice.voiceURI === selectedVoiceURI,
    );
    if (selectedVoice) utterance.voice = selectedVoice;
    utterance.rate = speechRate;
    utterance.pitch = speechPitch;
    utterance.volume = 1;

    utterance.onstart = () => {
      setSpeakingMessageId(message.id);
    };

    utterance.onend = () => {
      utteranceRef.current = null;
      setSpeakingMessageId(null);
    };

    utterance.onerror = (event) => {
      utteranceRef.current = null;
      setSpeakingMessageId(null);

      if (event.error !== "canceled" && event.error !== "interrupted") {
        setSpeechError("SomaBuddy could not finish speaking this response.");
      }
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const activeConversation = conversations.find(
    (conversation) => conversation.id === activeConversationId,
  );

  const messages = activeConversation?.messages ?? EMPTY_MESSAGES;

  const currentSubject = activeConversation
    ? activeConversation.subject
    : selectedSubject;

  const welcomeContent = getWelcomeContent(currentSubject);

  useEffect(() => {
    let id: string;

    try {
      const savedUserId = localStorage.getItem("somabuddy-chat-user");

      id =
        savedUserId && /^[A-Za-z0-9_-]{1,128}$/.test(savedUserId)
          ? savedUserId
          : crypto.randomUUID();

      localStorage.setItem("somabuddy-chat-user", id);
    } catch {
      id = crypto.randomUUID();
    }

    // Browser-only state is loaded after server rendering to avoid hydration mismatches.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUserId(id);

    try {
      const saved = localStorage.getItem(STORAGE_KEY);

      if (saved) {
        const parsed = JSON.parse(saved) as Partial<StoredWorkspace>;

        const loadedConversations = Array.isArray(parsed.conversations)
          ? parsed.conversations.filter(isConversation).slice(0, 100)
          : [];

        setConversations(loadedConversations);

        const savedActiveId =
          typeof parsed.activeConversationId === "string"
            ? parsed.activeConversationId
            : null;

        setActiveConversationId(
          loadedConversations.some((item) => item.id === savedActiveId)
            ? savedActiveId
            : null,
        );

        setSelectedSubject(
          isSubject(parsed.selectedSubject) ? parsed.selectedSubject : null,
        );

        setTheme(parsed.theme === "dark" ? "dark" : "light");
      }
    } catch {
      setStorageNotice(
        "Saved workspace data could not be read. A new local workspace is ready.",
      );
    }

    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;

    const timer = window.setTimeout(() => {
      try {
        const workspace: StoredWorkspace = {
          conversations: conversations.slice(0, 100),
          activeConversationId,
          selectedSubject,
          theme,
        };

        localStorage.setItem(STORAGE_KEY, JSON.stringify(workspace));
        setStorageNotice("");
      } catch {
        setStorageNotice(
          "This browser could not save the latest workspace changes.",
        );
      }
    }, 250);

    return () => window.clearTimeout(timer);
  }, [activeConversationId, conversations, hydrated, selectedSubject, theme]);

  useEffect(
    () => () => {
      if ("speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
    },
    [],
  );

  useEffect(() => {
    if (!showSettings && !mobileMenuOpen) return;

    const handleEscape = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape") {
        setShowSettings(false);
        setMobileMenuOpen(false);
      }
    };

    window.addEventListener("keydown", handleEscape);

    return () => window.removeEventListener("keydown", handleEscape);
  }, [mobileMenuOpen, showSettings]);

  useEffect(() => {
    scrollRef.current?.scrollTo({
      top: scrollRef.current.scrollHeight,
      behavior: "smooth",
    });
  }, [activeConversationId, messages, isLoading]);

  useEffect(() => {
    if (renamingId) renameRef.current?.focus();
  }, [renamingId]);

  const orderedConversations = useMemo(
    () => [...conversations].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [conversations],
  );

  const visibleConversations = useMemo(() => {
    const term = search.trim().toLocaleLowerCase();

    return orderedConversations.filter((conversation) =>
      term ? conversation.title.toLocaleLowerCase().includes(term) : true,
    );
  }, [orderedConversations, search]);

  const setConversation = useCallback(
    (id: string, update: (conversation: Conversation) => Conversation) => {
      setConversations((current) =>
        current.map((conversation) =>
          conversation.id === id ? update(conversation) : conversation,
        ),
      );
    },
    [],
  );

  const sendMessage = useCallback(
    async (query: string, retry = false, attachment: File | null = null) => {
      if (isLoading || isTranscribing || !query.trim()) return;

      const cleanQuery = query.trim();
      const now = new Date().toISOString();

      const existing = conversations.find(
        (item) => item.id === activeConversationId,
      );

      const conversationId = existing?.id ?? newId();

      const conversation: Conversation = existing ?? {
        id: conversationId,
        difyConversationId: null,
        title: "New chat",
        subject: selectedSubject,
        createdAt: now,
        updatedAt: now,
        messages: [],
      };

      const assistantId = newId();

      const userMessage: Message = {
        id: newId(),
        role: "user",
        content: cleanQuery,
        ...(attachment ? { imageName: attachment.name } : {}),
      };

      const assistantMessage: Message = {
        id: assistantId,
        role: "assistant",
        content: "",
      };

      setActiveConversationId(conversationId);
      setIsLoading(true);

      setConversations((current) => {
        const previous =
          current.find((item) => item.id === conversationId) ?? conversation;

        const nextMessages = retry
          ? previous.messages
              .filter((message) => !message.error)
              .concat(assistantMessage)
          : previous.messages.concat(userMessage, assistantMessage);

        const firstUserMessage = nextMessages.find(
          (message) => message.role === "user",
        );

        const nextConversation: Conversation = {
          ...previous,
          title:
            previous.title === "New chat" && firstUserMessage
              ? conversationTitle(firstUserMessage.content)
              : previous.title,
          updatedAt: now,
          messages: nextMessages,
        };

        return current.some((item) => item.id === conversationId)
          ? current.map((item) =>
              item.id === conversationId ? nextConversation : item,
            )
          : [nextConversation, ...current];
      });

      let completed = false;

      try {
        if (!userId) {
          throw new Error(
            "The chat is still getting ready. Please try again in a moment.",
          );
        }

        const headers: Record<string, string> = {
          Accept: "text/event-stream",
        };

        let body: BodyInit;

        if (attachment) {
          const formData = new FormData();

          formData.set("query", cleanQuery);
          formData.set("user", userId);
          formData.set(
            "conversation_id",
            conversation.difyConversationId ?? "",
          );
          formData.set("subject", conversation.subject ?? "");

          const field = SUPPORTED_IMAGE_TYPES.has(
            attachment.type.toLowerCase(),
          )
            ? "image"
            : "file";

          formData.set(field, attachment, attachment.name);
          body = formData;
        } else {
          headers["Content-Type"] = "application/json";

          body = JSON.stringify({
            query: cleanQuery,
            user: userId,
            conversation_id: conversation.difyConversationId,
            subject: conversation.subject,
          });
        }

        const response = await fetch("/api/chat", {
          method: "POST",
          headers,
          body,
        });

        if (!response.ok) {
          const payload = (await response.json().catch(() => null)) as
            | { error?: string }
            | null;

          throw new Error(
            payload?.error ||
              "The learning assistant is unavailable. Please try again.",
          );
        }

        if (!response.body) {
          throw new Error(
            "The learning assistant returned no response stream. Please try again.",
          );
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();

        let buffer = "";
        let receivedText = false;

        const processBlock = (block: string) => {
          const event = parseEvent(block);

          if (!event.data || event.data === "[DONE]") return;

          let data: Record<string, unknown>;

          try {
            data = JSON.parse(event.data) as Record<string, unknown>;
          } catch {
            return;
          }

          const eventName =
            typeof data.event === "string" ? data.event : event.event;

          const returnedConversationId = data.conversation_id;

          if (
            typeof returnedConversationId === "string" &&
            returnedConversationId
          ) {
            setConversation(conversationId, (item) => ({
              ...item,
              difyConversationId: returnedConversationId,
            }));
          }

          if (
            eventName === "error" ||
            data.status === 400 ||
            data.status === 500
          ) {
            const message =
              data.code === "conversation_not_exists"
                ? "This saved Dify conversation is no longer available. Start a new chat to continue learning."
                : typeof data.message === "string"
                  ? data.message
                  : "The assistant could not complete this response.";

            throw new Error(message);
          }

          if (
            (eventName === "message" || eventName === "agent_message") &&
            typeof data.answer === "string"
          ) {
            receivedText = true;

            setConversation(conversationId, (item) => ({
              ...item,
              updatedAt: new Date().toISOString(),
              messages: item.messages.map((message) =>
                message.id === assistantId
                  ? {
                      ...message,
                      content: message.content + data.answer,
                    }
                  : message,
              ),
            }));
          }
        };

        while (true) {
          const { done, value } = await reader.read();

          buffer += decoder.decode(value, { stream: !done });

          const blocks = buffer.split(/\r?\n\r?\n/);
          buffer = blocks.pop() ?? "";

          for (const block of blocks) {
            processBlock(block);
          }

          if (done) break;
        }

        if (buffer.trim()) {
          processBlock(buffer);
        }

        if (!receivedText) {
          throw new Error(
            "The assistant returned an empty response. Please try again.",
          );
        }

        completed = true;
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Something went wrong. Please try again.";

        setConversation(conversationId, (item) => ({
          ...item,
          messages: item.messages.map((entry) =>
            entry.id === assistantId
              ? {
                  ...entry,
                  content: entry.content || message,
                  error: true,
                }
              : entry,
          ),
        }));
      } finally {
        if (completed && attachment) {
          setSelectedAttachment(null);
        }

        setIsLoading(false);
        textareaRef.current?.focus();
      }
    },
    [
      activeConversationId,
      conversations,
      isLoading,
      isTranscribing,
      selectedSubject,
      setConversation,
      userId,
    ],
  );

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!input.trim() || isLoading || isTranscribing) return;

    const query = input.trim();

    setInput("");

    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }

    void sendMessage(query, false, selectedAttachment);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      event.currentTarget.form?.requestSubmit();
    }
  };

  const createNewConversation = (subject: Subject | null) => {
    if (isLoading || isTranscribing) return;

    const now = new Date().toISOString();

    const conversation: Conversation = {
      id: newId(),
      difyConversationId: null,
      title: "New chat",
      subject,
      createdAt: now,
      updatedAt: now,
      messages: [],
    };

    setConversations((current) => [conversation, ...current]);
    setActiveConversationId(conversation.id);
    setInput("");
    setSelectedAttachment(null);
    setAttachmentError("");
    setMobileMenuOpen(false);
    textareaRef.current?.focus();
  };

  const startNewConversation = () => createNewConversation(selectedSubject);

  const openConversation = (conversation: Conversation) => {
    if (isLoading || isTranscribing) return;

    setActiveConversationId(conversation.id);
    setSelectedSubject(conversation.subject);
    setSelectedAttachment(null);
    setAttachmentError("");
    setMobileMenuOpen(false);
    setRenamingId(null);
  };

  const changeSubject = (value: string) => {
    const subject = isSubject(value) ? value : null;

    if (subject === currentSubject || isLoading || isTranscribing) return;

    setSelectedSubject(subject);
    createNewConversation(subject);
  };

  const beginRename = (conversation: Conversation) => {
    setRenamingId(conversation.id);
    setRenameDraft(conversation.title);
  };

  const saveRename = (conversationId: string) => {
    const title = renameDraft.trim().slice(0, 80);

    if (title) {
      setConversation(conversationId, (item) => ({
        ...item,
        title,
        updatedAt: new Date().toISOString(),
      }));
    }

    setRenamingId(null);
  };

  const deleteConversation = (conversation: Conversation) => {
    if (!window.confirm(`Delete “${conversation.title}” from this browser?`)) {
      return;
    }

    setConversations((current) =>
      current.filter((item) => item.id !== conversation.id),
    );

    if (activeConversationId === conversation.id) {
      setActiveConversationId(null);
    }

    if (renamingId === conversation.id) {
      setRenamingId(null);
    }
  };

  const lastUserMessage =
    [...messages]
      .reverse()
      .find((message) => message.role === "user")?.content ?? "";

  return (
    <div className="chat-layout" data-theme={theme}>
      <aside
        className={`chat-sidebar${mobileMenuOpen ? " chat-sidebar-open" : ""}`}
      >
        <div className="chat-sidebar-top">
          <Brand />
          <button
            className="sidebar-close"
            onClick={() => setMobileMenuOpen(false)}
            aria-label="Close menu"
          >
            ×
          </button>
        </div>

        <button
          className="new-chat-button"
          onClick={startNewConversation}
          disabled={isLoading || isTranscribing}
        >
          <span>＋</span> New chat
        </button>

        <label className="conversation-search">
          <span aria-hidden="true">⌕</span>
          <input
            aria-label="Search conversations"
            placeholder="Search conversations"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </label>

        <section className="sidebar-subjects" aria-labelledby="subject-label">
          <div className="chat-sidebar-label" id="subject-label">
            LEARNING SUBJECT
          </div>

          <label className="subject-select-wrap">
            <span className="subject-select-icon" aria-hidden="true">
              ◈
            </span>

            <select
              aria-label="Choose a learning subject"
              value={currentSubject ?? ""}
              onChange={(event) => changeSubject(event.target.value)}
              disabled={isLoading || isTranscribing}
            >
              <option value="">Anything / no subject</option>
              {SUBJECTS.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>

            <span className="select-chevron" aria-hidden="true">
              ⌄
            </span>
          </label>

          <p className="subject-hint">
            Changing the subject starts a new chat; previous conversations keep
            their subjects.
          </p>
        </section>

        <div className="chat-sidebar-label history-label">
          <span>RECENT</span>
          <span>{visibleConversations.length}</span>
        </div>

        <nav className="conversation-list" aria-label="Recent conversations">
          {visibleConversations.length === 0 ? (
            <div className="history-empty">
              {search
                ? "No matching conversations."
                : "Your conversations will appear here."}
            </div>
          ) : (
            visibleConversations.map((conversation) => (
              <div
                className={`conversation-row${
                  conversation.id === activeConversationId
                    ? " conversation-active"
                    : ""
                }`}
                key={conversation.id}
              >
                {renamingId === conversation.id ? (
                  <form
                    className="conversation-rename-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      saveRename(conversation.id);
                    }}
                  >
                    <input
                      ref={renameRef}
                      value={renameDraft}
                      maxLength={80}
                      aria-label="Conversation title"
                      onChange={(event) => setRenameDraft(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === "Escape") {
                          setRenamingId(null);
                        }
                      }}
                    />

                    <button type="submit" aria-label="Save title">
                      ✓
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      className="conversation-open"
                      onClick={() => openConversation(conversation)}
                      aria-current={
                        conversation.id === activeConversationId
                          ? "page"
                          : undefined
                      }
                    >
                      <span className="conversation-icon" aria-hidden="true">
                        ◌
                      </span>

                      <span className="conversation-title">
                        {conversation.title}
                      </span>

                      <span className="conversation-date">
                        {formatDate(conversation.updatedAt)}
                      </span>
                    </button>

                    <span className="conversation-actions">
                      <button
                        onClick={() => beginRename(conversation)}
                        aria-label={`Rename ${conversation.title}`}
                        title="Rename conversation"
                      >
                        ✎
                      </button>

                      <button
                        onClick={() => deleteConversation(conversation)}
                        aria-label={`Delete ${conversation.title}`}
                        title="Delete conversation"
                      >
                        ×
                      </button>
                    </span>
                  </>
                )}
              </div>
            ))
          )}
        </nav>

        {storageNotice && (
          <p className="storage-notice" role="status">
            {storageNotice}
          </p>
        )}

        <div className="chat-sidebar-bottom">
          <span className="sidebar-buddy-icon">◉</span>

          <div className="profile-copy">
            <strong>Guest learner</strong>
            <small>Saved in this browser only</small>
          </div>

          <button
            className="settings-button"
            onClick={() => setShowSettings(true)}
            aria-label="Open settings"
            title="Settings"
          >
            ⚙
          </button>
        </div>
      </aside>

      {mobileMenuOpen && (
        <button
          className="sidebar-backdrop"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation"
        />
      )}

      <main className="chat-main">
        <header className="chat-header">
          <button
            className="mobile-menu-button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open menu"
          >
            <span />
            <span />
            <span />
          </button>

          <div className="chat-header-title">
            <span className="chat-status-dot" />
            <span>Learning space</span>
            <span className="header-separator">/</span>

            <span className="chat-header-subtitle">
              {activeConversation?.title ??
                currentSubject ??
                "A fresh conversation"}
            </span>
          </div>

          <div className="chat-header-actions">
            <Link href="/" className="chat-home-link">
              Home <span>↗</span>
            </Link>

            <button
              className="icon-button"
              onClick={startNewConversation}
              disabled={isLoading || isTranscribing}
              aria-label="Start a new conversation"
              title="Start a new conversation"
            >
              ＋
            </button>
          </div>
        </header>

        <div className="active-subject-banner" aria-live="polite">
          <span>Learning subject</span>
          <strong>{currentSubject ?? "None selected"}</strong>
        </div>

        <details className="chat-toolbox">
          <summary>
            <span>Tools &amp; capabilities</span>
            <span className="chat-tool-count">9 enabled</span>
          </summary>

          <div className="chat-toolbox-content">
            <p>
              Dify automatically chooses these tools when they fit your
              question.
            </p>

            <ul>
              <li>Speech to Text</li>
              <li>Google Search</li>
              <li>Google Image Search</li>
              <li>Text to Speech</li>
              <li>Current Time</li>
              <li>Local Time to Timestamp</li>
              <li>Timestamp to Local Time</li>
              <li>Convert Time to Equivalent Time Zone</li>
              <li>Weekday Calculator</li>
            </ul>

            <p>
              Attach images, documents, or audio below. Knowledge context is
              managed by an administrator.
            </p>
          </div>
        </details>

        <div
          className={`chat-scroll-area${
            messages.length === 0 ? " chat-scroll-empty" : ""
          }`}
          ref={scrollRef}
        >
          {messages.length === 0 ? (
            <div className="welcome-panel">
              <span className="welcome-mark">
                <span>◉</span>
                <i>✳</i>
              </span>

              <span className="eyebrow">YOUR CURIOSITY STARTS HERE</span>

              <h1>
                {welcomeContent.heading} <span>🧠✨</span>
              </h1>

              <p>{welcomeContent.description}</p>

              <strong>
                What would you like to learn today? <span>📚</span>
              </strong>

              <div className="welcome-subject">
                {currentSubject ? (
                  <>
                    Learning about <b>{currentSubject}</b> today
                  </>
                ) : (
                  "Choose a subject, or explore anything at all."
                )}
              </div>

              <div className="suggestion-list">
                {welcomeContent.suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    onClick={() =>
                      void sendMessage(suggestion, false, selectedAttachment)
                    }
                  >
                    {suggestion}
                    <span>↗</span>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="message-list" aria-live="polite">
              {messages.map((message) => (
                <article
                  className={`chat-message message-${message.role}${
                    message.error ? " message-error" : ""
                  }`}
                  key={message.id}
                >
                  {message.role === "assistant" && (
                    <span className="message-avatar">◉</span>
                  )}

                  <div className="message-content">
                    {message.role === "assistant" && (
                      <span className="message-author">SomaBuddy</span>
                    )}

                    <div className="message-bubble">
                      {message.imageName && (
                        <span className="message-attachment">
                          ▧ {message.imageName}
                        </span>
                      )}

                      {message.content ? (
                        message.role === "assistant" ? (
                          <MarkdownMessage content={message.content} />
                        ) : (
                          message.content
                        )
                      ) : isLoading &&
                        message === messages[messages.length - 1] ? (
                        <span
                          className="typing-indicator"
                          aria-label="SomaBuddy is thinking"
                        >
                          <i />
                          <i />
                          <i />
                        </span>
                      ) : null}
                    </div>

                    {message.error && (
                      <div className="message-error-actions">
                        <button
                          className="retry-button"
                          onClick={() =>
                            void sendMessage(lastUserMessage, true, selectedAttachment)
                          }
                          disabled={isLoading || isTranscribing}
                        >
                          ↻ Try again
                        </button>

                        {/no longer available|expired/i.test(message.content) && (
                          <button
                            className="retry-button new-conversation-button"
                            onClick={startNewConversation}
                            disabled={isLoading || isTranscribing}
                          >
                            Start a new chat ↗
                          </button>
                        )}
                      </div>
                    )}

                    {message.role === "assistant" &&
                      message.content &&
                      !message.error && (
                        <div className="message-audio-actions">
                          <button
                            className={`retry-button text-to-speech-button${
                              speakingMessageId === message.id
                                ? " listen-button-speaking"
                                : ""
                            }`}
                            onClick={() => {
                              if (speakingMessageId === message.id) {
                                window.speechSynthesis.cancel();
                                setSpeakingMessageId(null);
                                utteranceRef.current = null;
                              } else {
                                requestSpokenReply(message);
                              }
                            }}
                            disabled={
                              isLoading ||
                              (speakingMessageId !== null &&
                                speakingMessageId !== message.id)
                            }
                            aria-live="polite"
                          >
                            <span
                              className="text-to-speech-icon"
                              aria-hidden="true"
                            >
                              <svg viewBox="0 0 48 48" fill="none">
                                <rect
                                  width="48"
                                  height="48"
                                  rx="14"
                                  fill="#F2F1FF"
                                />
                                <path
                                  d="M11 19v10h7l9 7V12l-9 7h-7Z"
                                  fill="#6257D9"
                                />
                                <path
                                  d="M32 18a9 9 0 0 1 0 12M36 13a16 16 0 0 1 0 22"
                                  stroke="#D34895"
                                  strokeWidth="3"
                                  strokeLinecap="round"
                                />
                              </svg>
                            </span>
                            {speakingMessageId === message.id ? (
                              "Stop speaking"
                            ) : (
                              "Listen"
                            )}
                          </button>
                        </div>
                      )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>

        <div className="chat-composer-wrap">
          {attachmentError && (
            <p className="chat-alert" role="alert">
              {attachmentError}
            </p>
          )}

          {speechError && (
            <p className="chat-alert" role="alert">
              {speechError}
            </p>
          )}

          <form className="chat-composer" onSubmit={handleSubmit}>
            <div className="composer-attachments">
              <input
                ref={imageInputRef}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                aria-label="Choose an image"
                onChange={handleAttachmentSelection}
              />

              <input
                ref={cameraInputRef}
                className="sr-only"
                type="file"
                accept="image/jpeg,image/png,image/gif,image/webp"
                capture="environment"
                aria-label="Take a photo"
                onChange={handleAttachmentSelection}
              />

              <input
                ref={documentInputRef}
                className="sr-only"
                type="file"
                accept=".csv,.doc,.docx,.html,.htm,.md,.pdf,.pptx,.txt,.xlsx"
                aria-label="Choose a document"
                onChange={handleAttachmentSelection}
              />

              <input
                ref={audioInputRef}
                className="sr-only"
                type="file"
                accept="audio/mp3,audio/m4a,audio/wav,audio/amr,audio/mpga,.mp3,.m4a,.wav,.amr,.mpga"
                capture="user"
                aria-label="Choose audio to transcribe"
                onChange={handleAudioSelection}
              />

              <button
                type="button"
                className="image-attach-button"
                onClick={() => imageInputRef.current?.click()}
                disabled={isLoading || isTranscribing}
              >
                <span aria-hidden="true">▧</span> Add image
              </button>

              <button
                type="button"
                className="image-attach-button"
                onClick={() => cameraInputRef.current?.click()}
                disabled={isLoading || isTranscribing}
              >
                <span aria-hidden="true">◉</span> Take photo
              </button>

              <button
                type="button"
                className="image-attach-button"
                onClick={() => documentInputRef.current?.click()}
                disabled={isLoading || isTranscribing}
              >
                <span aria-hidden="true">▤</span> Add document
              </button>

              <button
                type="button"
                className="image-attach-button"
                onClick={() => audioInputRef.current?.click()}
                disabled={isLoading || isTranscribing}
              >
                <span aria-hidden="true">♫</span>{" "}
                {isTranscribing ? "Transcribing…" : "Transcribe audio"}
              </button>

              {selectedAttachment && (
                <div className="selected-image-chip">
                  <span title={selectedAttachment.name}>
                    {selectedAttachment.name}
                  </span>

                  <button
                    type="button"
                    onClick={() => {
                      setSelectedAttachment(null);
                      setAttachmentError("");
                    }}
                    disabled={isLoading || isTranscribing}
                    aria-label={`Remove ${selectedAttachment.name}`}
                  >
                    ×
                  </button>
                </div>
              )}
            </div>

            <label className="sr-only" htmlFor="chat-input">
              Your message
            </label>

            <textarea
              id="chat-input"
              ref={textareaRef}
              value={input}
              onChange={(event) => {
                setInput(event.target.value);
                event.target.style.height = "auto";
                event.target.style.height = `${Math.min(
                  event.target.scrollHeight,
                  180,
                )}px`;
              }}
              onKeyDown={handleKeyDown}
              placeholder={
                currentSubject
                  ? `Ask anything about ${currentSubject}...`
                  : "Ask anything you’re curious about..."
              }
              maxLength={10_000}
              rows={1}
              disabled={isLoading || isTranscribing}
            />

            <button
              type="submit"
              className="send-button"
              disabled={!input.trim() || isLoading}
              aria-label="Send message"
            >
              {isLoading ? (
                <span className="send-spinner" />
              ) : (
                <span aria-hidden="true">↑</span>
              )}
            </button>

            <div className="composer-meta">
              <span>
                <span className="composer-spark">✳</span> Learning is a
                conversation.
              </span>
              <span>Enter to send · Shift + Enter for a new line</span>
            </div>
          </form>

          <p className="chat-disclaimer">
            SomaBuddy can make mistakes. Check important information with
            trusted sources.
          </p>
        </div>
      </main>

      {showSettings && (
        <div
          className="workspace-overlay"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) {
              setShowSettings(false);
            }
          }}
        >
          <section
            className="settings-dialog"
            role="dialog"
            aria-modal="true"
            aria-labelledby="settings-title"
          >
            <div className="settings-heading">
              <div>
                <span className="eyebrow">YOUR WORKSPACE</span>
                <h2 id="settings-title">Settings</h2>
              </div>

              <button
                onClick={() => setShowSettings(false)}
                aria-label="Close settings"
              >
                ×
              </button>
            </div>

            <div className="settings-row">
              <div>
                <strong>Appearance</strong>
                <small>Choose a comfortable chat theme.</small>
              </div>

              <div className="theme-options" role="group" aria-label="Appearance">
                {(["light", "dark"] as const).map((option) => (
                  <button
                    key={option}
                    className={
                      theme === option ? "theme-option-selected" : ""
                    }
                    onClick={() => setTheme(option)}
                    aria-pressed={theme === option}
                  >
                    {option === "light" ? "☼" : "☾"}{" "}
                    <span>{option === "light" ? "Light" : "Dark"}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="settings-row" style={{ alignItems: "flex-start", flexDirection: "column", gap: 14 }}>
              <div>
                <strong>Voice settings</strong>
                <small>Choose how SomaBuddy reads replies aloud. Options depend on your browser and device.</small>
              </div>

              <label style={{ display: "grid", gap: 6, width: "100%" }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Voice</span>
                <select
                  value={selectedVoiceURI}
                  onChange={(event) =>
                    setSpeechSettings((current) => ({
                      ...current,
                      voiceURI: event.target.value,
                    }))
                  }
                  style={{ width: "100%", minHeight: 40, padding: "8px 10px", borderRadius: 10, border: "1px solid var(--border, #d8dce5)", background: "var(--surface, white)", color: "inherit" }}
                >
                  <option value="">Default browser voice</option>
                  {availableVoices.map((voice) => (
                    <option key={voice.voiceURI} value={voice.voiceURI}>
                      {voice.name}{voice.lang ? ` (${voice.lang})` : ""}{voice.default ? " — Default" : ""}
                    </option>
                  ))}
                </select>
              </label>

              <label style={{ display: "grid", gap: 6, width: "100%" }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Pitch: {speechPitch.toFixed(1)}</span>
                <input
                  type="range"
                  min="0.5"
                  max="2"
                  step="0.1"
                  value={speechPitch}
                  onChange={(event) =>
                    setSpeechSettings((current) => ({
                      ...current,
                      pitch: Number(event.target.value),
                    }))
                  }
                  style={{ width: "100%" }}
                />
              </label>

              <label style={{ display: "grid", gap: 6, width: "100%" }}>
                <span style={{ fontSize: 13, fontWeight: 600 }}>Speaking speed: {speechRate.toFixed(2)}×</span>
                <input
                  type="range"
                  min="0.5"
                  max="1.5"
                  step="0.05"
                  value={speechRate}
                  onChange={(event) =>
                    setSpeechSettings((current) => ({
                      ...current,
                      rate: Number(event.target.value),
                    }))
                  }
                  style={{ width: "100%" }}
                />
              </label>

              <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                <button
                  type="button"
                  className="settings-link"
                  onClick={() => {
                    setSpeechSettings(DEFAULT_SPEECH_SETTINGS);
                  }}
                >
                  Reset voice
                </button>
                <button
                  type="button"
                  className="settings-link"
                  onClick={() => {
                    const preview = messages.find((item) => item.role === "assistant" && item.content && !item.error);
                    if (preview) requestSpokenReply({ ...preview, content: "Hello! This is how SomaBuddy will sound with your current voice settings." });
                    else requestSpokenReply({ id: "voice-preview", role: "assistant", content: "Hello! This is how SomaBuddy will sound with your current voice settings." });
                  }}
                >
                  Test voice
                </button>
              </div>
              {!availableVoices.length && (
                <small>Your browser has not loaded its voice list yet. You can still use the default voice.</small>
              )}
            </div>

            <div className="settings-row">
              <div>
                <strong>Knowledge sources</strong>
                <small>
                  Administrator access is required to add shared sources.
                </small>
              </div>

              <Link
                className="settings-link"
                href="/admin/knowledge"
                onClick={() => setShowSettings(false)}
              >
                Manage sources ↗
              </Link>
            </div>

            <div className="settings-note">
              <span>i</span>
              <p>
                Conversation titles and messages are stored only in this
                browser. There is no account or cross-device sync. Deleting a
                conversation here does not delete data held by Dify. Chat files
                are processed by Dify; administrator imports are stored in the
                shared Knowledge base.
              </p>
            </div>

            <div className="settings-footer">
              <span>Powered by the SomaBuddy Dify application</span>
              <button onClick={() => setShowSettings(false)}>Done</button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
