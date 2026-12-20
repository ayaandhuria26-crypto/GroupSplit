import { messagePage } from "../frontend/pages.ts";

export type Reply = {
  status: number;
  headers: Record<string, string>;
  body: string;
};

export function html(body: string, status = 200): Reply {
  return { status, headers: { "Content-Type": "text/html; charset=utf-8" }, body };
}

export function javascript(body: string): Reply {
  return { status: 200, headers: { "Content-Type": "text/javascript; charset=utf-8" }, body };
}

export function redirect(location: string): Reply {
  return { status: 302, headers: { Location: location }, body: "" };
}

export function errorPage(status: number, title: string, message: string): Reply {
  return html(messagePage({ title, message, linkHref: "/", linkText: "Back to start" }), status);
}
