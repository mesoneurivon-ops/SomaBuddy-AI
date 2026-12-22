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
