import { LINKABLE_MIME_TYPES, MAX_PICKED_FILES } from "@/middle/files/rules";

export type PickedFile = { id: string; name: string };

// Typings for the parts of Google's Picker library we use.
type Picker = { setVisible(visible: boolean): void };
type PickerBuilder = {
  addView(view: DocsView): PickerBuilder;
  enableFeature(feature: string): PickerBuilder;
  setMaxItems(max: number): PickerBuilder;
  setTitle(title: string): PickerBuilder;
  setOAuthToken(token: string): PickerBuilder;
  setDeveloperKey(key: string): PickerBuilder;
  setAppId(appId: string): PickerBuilder;
  setCallback(callback: (response: { action: string; docs?: PickedFile[] }) => void): PickerBuilder;
  build(): Picker;
};
type DocsView = { setMimeTypes(mimeTypes: string): unknown; setMode(mode: string): unknown };
type PickerLibrary = {
  PickerBuilder: new () => PickerBuilder;
  DocsView: new (viewId: string) => DocsView;
  ViewId: { DOCS: string };
  DocsViewMode: { LIST: string };
  Feature: { MULTISELECT_ENABLED: string };
  Action: { PICKED: string; CANCEL: string; ERROR: string };
};

declare global {
  interface Window {
    gapi?: { load(name: string, options: { callback: () => void; onerror: () => void }): void };
    google?: { picker?: PickerLibrary };
  }
}

const SCRIPT_URL = "https://apis.google.com/js/api.js";
const GIVE_UP_AFTER_MS = 20_000;

let library: Promise<PickerLibrary> | null = null;

function loadLibrary(): Promise<PickerLibrary> {
  library ??= new Promise<PickerLibrary>((resolve, reject) => {
    const fail = () => reject(new Error("Google's file list didn't load"));
    setTimeout(fail, GIVE_UP_AFTER_MS);

    const loadPicker = () =>
      window.gapi?.load("picker", {
        callback: () => (window.google?.picker ? resolve(window.google.picker) : fail()),
        onerror: fail,
      });
    if (window.gapi) return loadPicker();

    const script = document.createElement("script");
    script.src = SCRIPT_URL;
    script.onload = loadPicker;
    script.onerror = fail;
    document.head.append(script);
  }).catch((error: unknown) => {
    // Forget the failed try, so pressing the button again starts over.
    library = null;
    throw error;
  });
  return library;
}

// Starts the download early. If it fails, pickGoogleFiles tries again.
export function warmUpPicker(): void {
  loadLibrary().catch(() => undefined);
}

// Opens Google's file list. Resolves with the picked files, or with none when
// the person closed it.
export async function pickGoogleFiles(access: {
  accessToken: string;
  apiKey: string;
  appId: string;
}): Promise<PickedFile[]> {
  const google = await loadLibrary();

  const docsAndSlides = new google.DocsView(google.ViewId.DOCS);
  docsAndSlides.setMimeTypes(LINKABLE_MIME_TYPES.join(","));
  docsAndSlides.setMode(google.DocsViewMode.LIST);

  return new Promise((resolve, reject) => {
    const picker = new google.PickerBuilder()
      .addView(docsAndSlides)
      .enableFeature(google.Feature.MULTISELECT_ENABLED)
      .setMaxItems(MAX_PICKED_FILES)
      .setTitle("Pick Google Docs and Slides")
      .setOAuthToken(access.accessToken)
      .setDeveloperKey(access.apiKey)
      .setAppId(access.appId)
      .setCallback(({ action, docs = [] }) => {
        if (action === google.Action.PICKED) finish(docs);
        if (action === google.Action.CANCEL) finish([]);
        if (action === google.Action.ERROR) {
          picker.setVisible(false);
          reject(new Error("Google's file list reported a problem"));
        }
      })
      .build();

    function finish(docs: PickedFile[]) {
      document.removeEventListener("keydown", closeOnEscape);
      resolve(docs);
    }

    // On a network that blocks Google's list, all that opens is an empty box
    // without a close button. Escape is the way out.
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key !== "Escape") return;
      picker.setVisible(false);
      finish([]);
    }

    document.addEventListener("keydown", closeOnEscape);
    picker.setVisible(true);
  });
}
