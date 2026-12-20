import { readFileSync } from "node:fs";
import { escapeHtml, layout } from "./layout.ts";

export type CheckView = {
  id: string;
  title: string;
  status: "pass" | "fail";
  details: string;
};

export const pickerScript = readFileSync(new URL("./assets/picker.js", import.meta.url), "utf8");

export function startPage({ consentUrl, savedTokenDate }: { consentUrl: string; savedTokenDate: string | null }): string {
  const savedToken = savedTokenDate
    ? `<p class="muted">A refresh token was saved on ${escapeHtml(savedTokenDate)}.
         <a href="/refresh-test">Test saved refresh token</a> (run this 7+ days later for check 4).</p>`
    : "";

  return layout(
    "Google access test",
    `<p>Step 1: sign in with your Google account. GroupSplit only asks to see files you pick.</p>
     <p><a class="button" href="${escapeHtml(consentUrl)}">Sign in with Google</a></p>
     ${savedToken}`,
  );
}

export function pickerPage(config: { accessToken: string; apiKey: string; appId: string }): string {
  // "<" is escaped so the JSON can't close the <script> tag early.
  const configJson = JSON.stringify(config).replaceAll("<", "\\u003c");

  return layout(
    "Pick a Google Doc",
    `<p>Step 2: choose a Google Doc that has been edited a few times.</p>
     <p><button class="button" id="open-picker">Open the Google Picker</button></p>
     <p id="status" class="muted" role="status"></p>
     <script type="application/json" id="picker-config">${configJson}</script>
     <script src="https://apis.google.com/js/api.js"></script>
     <script src="/assets/picker.js"></script>`,
  );
}

export function resultsPage({ results, savedTo }: { results: CheckView[]; savedTo: string | null }): string {
  const passed = results.filter((r) => r.status === "pass").length;
  const rows = results
    .map(
      (r) => `<li>
        <span class="badge ${r.status}">${r.status}</span><strong>${escapeHtml(r.id)}. ${escapeHtml(r.title)}</strong>
        <div class="muted">${escapeHtml(r.details)}</div>
      </li>`,
    )
    .join("");

  return layout(
    "Test results",
    `<p>${passed} of ${results.length} checks passed.</p>
     <ul class="results">${rows}</ul>
     ${savedTo ? `<p class="muted">Saved to ${escapeHtml(savedTo)}</p>` : ""}
     <p><a href="/">Back to start</a></p>`,
  );
}

export function messagePage(props: { title: string; message: string; linkHref: string; linkText: string }): string {
  return layout(
    props.title,
    `<p>${escapeHtml(props.message)}</p><p><a href="${escapeHtml(props.linkHref)}">${escapeHtml(props.linkText)}</a></p>`,
  );
}
