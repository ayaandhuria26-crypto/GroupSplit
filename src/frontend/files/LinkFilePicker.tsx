"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { linkPickedFile, startPickerSession } from "@/middle/files/actions";
import { primaryButton } from "@/frontend/shared/styles";

// Minimal typings for the parts of Google's Picker library we use.
type PickerDoc = { id: string };
type PickerResponse = { action: string; docs?: PickerDoc[] };
type PickerBuilder = {
  addView(view: unknown): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setAppId(appId: string): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  setCallback(callback: (response: PickerResponse) => void): PickerBuilder;
  build(): { setVisible(visible: boolean): void };
};
type GooglePickerNamespace = {
  PickerBuilder: new () => PickerBuilder;
  DocsView: new (viewId: string) => { setMode?(mode: string): unknown };
  ViewId: { DOCUMENTS: string; PRESENTATIONS: string };
  Action: { PICKED: string; CANCEL: string };
};

declare global {
  interface Window {
    gapi?: { load(name: string, options: { callback: () => void; onerror?: () => void }): void };
    google?: { picker?: GooglePickerNamespace };
  }
}

const GAPI_SRC = "https://apis.google.com/js/api.js";
let pickerLibrary: Promise<GooglePickerNamespace> | null = null;

function loadPickerLibrary(): Promise<GooglePickerNamespace> {
  pickerLibrary ??= new Promise<GooglePickerNamespace>((resolve, reject) => {
    const loadPicker = () => {
      window.gapi!.load("picker", {
        callback: () => (window.google?.picker ? resolve(window.google.picker) : reject(new Error("Picker missing"))),
        onerror: () => reject(new Error("Picker failed to load")),
      });
    };

    if (window.gapi) return loadPicker();

    const script = document.createElement("script");
    script.src = GAPI_SRC;
    script.async = true;
    script.onload = loadPicker;
    script.onerror = () => reject(new Error("Google script failed to load"));
    document.head.appendChild(script);
  }).catch((error: unknown) => {
    pickerLibrary = null;
    throw error;
  });
  return pickerLibrary;
}

type Status =
  | { tone: "idle" }
  | { tone: "working"; text: string }
  | { tone: "success"; text: string }
  | { tone: "error"; text: string; reconnect: boolean };

export function LinkFilePicker({ projectId, connectHref }: { projectId: string; connectHref: string }) {
  const router = useRouter();
  const [status, setStatus] = useState<Status>({ tone: "idle" });
  const [pending, startTransition] = useTransition();

  function showError(text: string, reason?: string) {
    setStatus({ tone: "error", text, reconnect: reason === "reconnect" || reason === "not_connected" });
  }

  function onPicked(fileId: string) {
    setStatus({ tone: "working", text: "Checking the file with Google…" });
    startTransition(async () => {
      const result = await linkPickedFile(projectId, fileId);
      if (!result.ok) return showError(result.message, result.reason);
      setStatus({ tone: "success", text: `Linked \u201c${result.title}\u201d.` });
      router.refresh();
    });
  }

  function openPicker() {
    setStatus({ tone: "working", text: "Opening Google Drive…" });
    startTransition(async () => {
      const session = await startPickerSession(projectId);
      if (!session.ok) return showError(session.message, session.reason);

      let picker: GooglePickerNamespace;
      try {
        picker = await loadPickerLibrary();
      } catch {
        return showError("Google Drive's file picker didn't load. Check your connection and try again.");
      }

      setStatus({ tone: "idle" });
      new picker.PickerBuilder()
        .setTitle("Pick a Google Doc or Slides file")
        .addView(new picker.DocsView(picker.ViewId.DOCUMENTS))
        .addView(new picker.DocsView(picker.ViewId.PRESENTATIONS))
        .setOAuthToken(session.accessToken)
        .setDeveloperKey(session.apiKey)
        .setAppId(session.appId)
        .setCallback((response) => {
          const fileId = response.action === picker.Action.PICKED ? response.docs?.[0]?.id : undefined;
          if (fileId) onPicked(fileId);
        })
        .build()
        .setVisible(true);
    });
  }

  return (
    <div>
      <button type="button" onClick={openPicker} disabled={pending} className={primaryButton}>
        Link a Google file
      </button>

      <div aria-live="polite" className="mt-3 min-h-6 text-sm">
        {status.tone === "working" && <p className="text-muted">{status.text}</p>}
        {status.tone === "success" && <p className="text-green-700 dark:text-green-400">{status.text}</p>}
        {status.tone === "error" && (
          <p className="text-red-700 dark:text-red-300">
            {status.text}{" "}
            {status.reconnect && (
              <a href={connectHref} className="font-medium underline">
                Reconnect Google Drive
              </a>
            )}
          </p>
        )}
      </div>
    </div>
  );
}
