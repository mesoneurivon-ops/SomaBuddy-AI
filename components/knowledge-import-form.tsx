"use client";

import { FormEvent, useRef, useState } from "react";

export function KnowledgeImportForm() {
  const [adminToken, setAdminToken] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus("");
    setError("");

    if (!file) {
      setError("Choose a Knowledge source to import.");
      return;
    }
    if (!adminToken.trim()) {
      setError("Enter the Knowledge administrator token.");
      return;
    }
    if (!file.size || file.size > 10 * 1024 * 1024) {
      setError("Choose a source file that is 10 MB or smaller.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formData = new FormData();
      formData.set("file", file, file.name);
      const response = await fetch("/api/knowledge/import", {
        method: "POST",
        headers: { "X-Knowledge-Admin-Token": adminToken.trim() },
        body: formData,
      });
      const payload = (await response.json().catch(() => null)) as
        | { error?: string; batchId?: string; name?: string }
        | null;
      if (!response.ok) {
        throw new Error(payload?.error || "The Knowledge source could not be imported.");
      }

      setStatus(
        `${payload?.name || file.name} was sent to Dify for indexing. It may take a little while before it is available as context.`,
      );
      setFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setAdminToken("");
    } catch (caught) {
      setError(
        caught instanceof Error
          ? caught.message
          : "The Knowledge source could not be imported.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form className="knowledge-import-form" onSubmit={handleSubmit}>
      <label>
        <span>Administrator token</span>
        <input
          type="password"
          value={adminToken}
          maxLength={256}
          autoComplete="off"
          onChange={(event) => setAdminToken(event.target.value)}
          required
        />
      </label>
      <label>
        <span>Source document (up to 10 MB)</span>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,.doc,.docx,.html,.htm,.md,.pdf,.pptx,.txt,.xlsx"
          onChange={(event) => setFile(event.target.files?.[0] ?? null)}
          required
        />
      </label>
      {file && <p className="knowledge-selected-file">Selected: {file.name}</p>}
      {error && <p className="knowledge-form-error" role="alert">{error}</p>}
      {status && <p className="knowledge-form-status" role="status">{status}</p>}
      <button type="submit" disabled={isSubmitting}>
        {isSubmitting ? "Importing…" : "Import to Knowledge"}
      </button>
    </form>
  );
}
