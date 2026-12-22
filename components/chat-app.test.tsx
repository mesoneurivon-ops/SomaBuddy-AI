// @vitest-environment jsdom

import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ChatApp } from "./chat-app";

const STORAGE_KEY = "somabuddy-workspace-v1";

function streamingResponse() {
  return new Response(
    'event: message\ndata: {"event":"message","answer":"Photosynthesis uses light to make sugars.","conversation_id":"dify-biology-1"}\n\n',
    {
      headers: { "Content-Type": "text/event-stream" },
    },
  );
}

describe("ChatApp conversation state", () => {
  let fetchMock: ReturnType<typeof vi.fn<typeof fetch>>;

  beforeEach(() => {
    localStorage.clear();
    localStorage.setItem("somabuddy-chat-user", "test-browser-id");
    Object.defineProperty(HTMLElement.prototype, "scrollTo", {
      configurable: true,
      value: vi.fn(),
    });
    fetchMock = vi.fn<typeof fetch>().mockResolvedValue(streamingResponse());
    vi.stubGlobal("fetch", fetchMock);
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it("deletes the active conversation after confirmation and saves the removal", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations: [
          {
            id: "math-chat",
            difyConversationId: "dify-math",
            title: "Algebra lesson",
            subject: "Mathematics",
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
            messages: [
              {
                id: "math-message",
                role: "user",
                content: "Explain algebra.",
              },
            ],
          },
        ],
        activeConversationId: "math-chat",
        selectedSubject: "Mathematics",
        theme: "light",
      }),
    );
    const confirmMock = vi.spyOn(window, "confirm").mockReturnValue(true);

    render(<ChatApp />);

    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Algebra lesson" }),
    );

    expect(confirmMock).toHaveBeenCalledWith(
      "Delete “Algebra lesson” from this browser?",
    );
    expect(screen.queryByText("Explain algebra.")).toBeNull();
    expect(screen.getByText("Your conversations will appear here.")).toBeTruthy();

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as {
        conversations?: unknown[];
        activeConversationId?: string | null;
      };
      expect(saved.conversations).toEqual([]);
      expect(saved.activeConversationId).toBeNull();
    });
  });

  it("restores the selected subject when navigating between saved conversations", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations: [
          {
            id: "math-chat",
            difyConversationId: "dify-math",
            title: "Algebra lesson",
            subject: "Mathematics",
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
            messages: [
              {
                id: "math-message",
                role: "user",
                content: "Explain algebra.",
              },
            ],
          },
          {
            id: "physics-chat",
            difyConversationId: "dify-physics",
            title: "Motion lesson",
            subject: "Physics",
            createdAt: "2026-01-02T10:00:00.000Z",
            updatedAt: "2026-01-02T10:00:00.000Z",
            messages: [
              {
                id: "physics-message",
                role: "user",
                content: "Explain motion.",
              },
            ],
          },
        ],
        activeConversationId: "math-chat",
        selectedSubject: "Mathematics",
        theme: "light",
      }),
    );

    render(<ChatApp />);

    const subjectSelect = await screen.findByRole("combobox", {
      name: "Choose a learning subject",
    });
    expect((subjectSelect as HTMLSelectElement).value).toBe("Mathematics");

    fireEvent.click(
      screen.getByRole("button", { name: /^Motion lesson/ }),
    );
    await waitFor(() =>
      expect((subjectSelect as HTMLSelectElement).value).toBe("Physics"),
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("shows Dify tools and an administrator Knowledge entry", () => {
    render(<ChatApp />);

    expect(screen.getByText("Tools & capabilities")).toBeTruthy();
    expect(screen.getByText("Google Search")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Open settings" }));
    expect(screen.getByRole("link", { name: "Manage sources ↗" })).toBeTruthy();
  });

  it("sends a selected document with a chat message", async () => {
    render(<ChatApp />);
    const document = new File(["lesson notes"], "lesson.pdf", {
      type: "application/pdf",
    });

    fireEvent.change(screen.getByLabelText("Choose a document"), {
      target: { files: [document] },
    });
    fireEvent.change(screen.getByLabelText("Your message"), {
      target: { value: "Explain photosynthesis." },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send message" }));

    expect(await screen.findByText(/Photosynthesis uses light/)).toBeTruthy();
    const body = fetchMock.mock.calls[0][1]?.body as FormData;
    expect((body.get("file") as File).name).toBe("lesson.pdf");
    expect(body.get("image")).toBeNull();
  });

  it("transcribes selected audio into the message draft", async () => {
    fetchMock
      .mockResolvedValueOnce(Response.json({ text: "What is photosynthesis?" }))
      .mockResolvedValueOnce(streamingResponse());
    render(<ChatApp />);
    const audio = new File(["audio bytes"], "question.mp3", {
      type: "audio/mpeg",
    });

    fireEvent.change(screen.getByLabelText("Choose audio to transcribe"), {
      target: { files: [audio] },
    });

    expect(await screen.findByDisplayValue("What is photosynthesis?")).toBeTruthy();
    const transcriptionRequest = fetchMock.mock.calls[0][1]?.body as FormData;
    expect(transcriptionRequest.get("action")).toBe("transcribe");
    expect((transcriptionRequest.get("file") as File).name).toBe("question.mp3");

    fireEvent.click(screen.getByRole("button", { name: "Send message" }));
    expect(await screen.findByText(/Photosynthesis uses light/)).toBeTruthy();
  });

  it("shows a text-to-speech icon and toggles browser speech playback", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        conversations: [
          {
            id: "speech-chat",
            difyConversationId: "dify-speech",
            title: "Spoken lesson",
            subject: null,
            createdAt: "2026-01-01T10:00:00.000Z",
            updatedAt: "2026-01-01T10:00:00.000Z",
            messages: [
              {
                id: "speech-message",
                role: "assistant",
                content: "A spoken assistant answer.",
              },
            ],
          },
        ],
        activeConversationId: "speech-chat",
        selectedSubject: null,
        theme: "light",
      }),
    );
    class MockSpeechSynthesisUtterance {
      rate = 1;
      pitch = 1;
      volume = 1;
      onstart: (() => void) | null = null;
      onend: (() => void) | null = null;
      onerror: ((event: { error: string }) => void) | null = null;

      constructor(readonly text: string) {}
    }
    const speakMock = vi.fn((utterance: MockSpeechSynthesisUtterance) => {
      utterance.onstart?.();
    });
    const cancelMock = vi.fn();
    vi.stubGlobal("SpeechSynthesisUtterance", MockSpeechSynthesisUtterance);
    vi.stubGlobal("speechSynthesis", {
      speak: speakMock,
      cancel: cancelMock,
      getVoices: () => [],
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });

    render(<ChatApp />);
    const listenButton = await screen.findByRole("button", { name: "Listen" });
    expect(listenButton.querySelector("svg")).toBeTruthy();
    fireEvent.click(listenButton);

    expect(screen.getByRole("button", { name: "Stop speaking" })).toBeTruthy();
    expect(speakMock).toHaveBeenCalledOnce();
    expect(speakMock.mock.calls[0][0].text).toBe("A spoken assistant answer.");

    fireEvent.click(screen.getByRole("button", { name: "Stop speaking" }));
    expect(screen.getByRole("button", { name: "Listen" })).toBeTruthy();
    expect(cancelMock).toHaveBeenCalledTimes(2);
  });

  it("sends a captured photo suggestion with the active subject and persists the conversation", async () => {
    render(<ChatApp />);

    const subjectSelect = await screen.findByRole("combobox", {
      name: "Choose a learning subject",
    });
    fireEvent.change(subjectSelect, { target: { value: "Biology" } });

    const cameraInput = screen.getByLabelText("Take a photo");
    expect(cameraInput.getAttribute("capture")).toBe("environment");
    const photo = new File(
      [new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10])],
      "camera-photo.jpg",
      { type: "image/jpeg" },
    );
    fireEvent.change(cameraInput, { target: { files: [photo] } });

    fireEvent.click(
      screen.getByRole("button", { name: /Explain photosynthesis\./ }),
    );

    expect(await screen.findByText(/Photosynthesis uses light/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const requestBody = fetchMock.mock.calls[0][1]?.body as FormData;
    expect(requestBody.get("query")).toBe("Explain photosynthesis.");
    expect(requestBody.get("user")).toBe("test-browser-id");
    expect(requestBody.get("subject")).toBe("Biology");
    expect((requestBody.get("image") as File).name).toBe("camera-photo.jpg");

    await waitFor(() => {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}") as {
        conversations?: Array<{
          subject: string;
          difyConversationId: string;
          messages: Array<{ content: string; imageName?: string }>;
        }>;
      };
      expect(saved.conversations).toHaveLength(1);
      expect(saved.conversations?.[0].subject).toBe("Biology");
      expect(saved.conversations?.[0].difyConversationId).toBe("dify-biology-1");
      expect(saved.conversations?.[0].messages).toEqual(
        expect.arrayContaining([
          expect.objectContaining({
            content: "Explain photosynthesis.",
            imageName: "camera-photo.jpg",
          }),
          expect.objectContaining({
            content: "Photosynthesis uses light to make sugars.",
          }),
        ]),
      );
    });
  });
});
