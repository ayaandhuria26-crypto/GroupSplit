export function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function layout(title: string, content: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(title)} · GroupSplit Google test</title>
  <style>
    :root { color-scheme: light dark; --pass: #188038; --fail: #d93025; }
    body { font-family: system-ui, sans-serif; max-width: 760px; margin: 40px auto; padding: 0 16px; line-height: 1.5; }
    .button { display: inline-block; padding: 10px 16px; border-radius: 6px; border: 1px solid currentColor;
              background: none; color: inherit; font: inherit; text-decoration: none; cursor: pointer; }
    .results { list-style: none; padding: 0; }
    .results li { padding: 12px 0; border-bottom: 1px solid #8884; }
    .badge { font-weight: 700; text-transform: uppercase; margin-right: 8px; }
    .pass { color: var(--pass); }
    .fail { color: var(--fail); }
    .muted { opacity: 0.75; }
  </style>
</head>
<body>
  <h1>${escapeHtml(title)}</h1>
  ${content}
</body>
</html>`;
}
