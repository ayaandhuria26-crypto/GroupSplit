// Shared plumbing for calling Google APIs with an access token.

export class GoogleApiError extends Error {
  readonly status: number;
  readonly details: unknown;

  constructor(message: string, status: number, details: unknown) {
    super(message);
    this.name = "GoogleApiError";
    this.status = status;
    this.details = details;
  }

  // A one-line explanation that includes Google's own error message when there is one.
  get summary(): string {
    const googleMessage = extractGoogleMessage(this.details);
    return googleMessage ? `${this.message}: ${googleMessage}` : this.message;
  }
}

type RequestOptions = {
  method?: "GET" | "POST";
  body?: unknown;
  responseType?: "json" | "text";
};

export async function googleRequest<T>(
  url: string,
  accessToken: string,
  { method = "GET", body, responseType = "json" }: RequestOptions = {},
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  if (!response.ok) {
    const path = new URL(url).pathname;
    throw new GoogleApiError(`Google returned ${response.status} for ${path}`, response.status, await readBody(response));
  }

  return (responseType === "text" ? await response.text() : await response.json()) as T;
}

export async function readBody(response: Response): Promise<unknown> {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

// Google uses two error shapes:
//   APIs:           { error: { message: "..." } }
//   OAuth endpoint: { error: "invalid_grant", error_description: "..." }
function extractGoogleMessage(details: unknown): string | null {
  if (typeof details !== "object" || details === null || !("error" in details)) return null;

  const { error } = details as { error: unknown; error_description?: unknown };
  if (typeof error === "string") {
    const description = (details as { error_description?: unknown }).error_description;
    return typeof description === "string" ? `${error} (${description})` : error;
  }
  if (typeof error === "object" && error !== null && "message" in error) {
    return String((error as { message: unknown }).message);
  }
  return null;
}
