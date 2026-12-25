import { shortNames } from "@/middle/tasks/names";

// Finds the links and the @names in a message.

export type MessagePart = { type: "text" | "mention"; text: string } | { type: "link"; text: string; href: string };

type Person = { userId: string; name: string };

export const EVERYONE = "everyone";

// What people type after the @: a first name, or the full name when two people
// share a first name.
export function mentionNames(members: readonly Person[]): Person[] {
  return shortNames(members, "").map(({ userId, name }) => ({ userId, name }));
}

function mentionPattern(members: readonly Person[]): RegExp {
  const names = [...mentionNames(members).map(({ name }) => name), EVERYONE]
    // The longest first, or "@Ann" would be found inside "@Anna Lee".
    .sort((a, b) => b.length - a.length)
    .map((name) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`(?<![\\p{L}\\p{N}])@(${names.join("|")})(?![\\p{L}\\p{N}])`, "giu");
}

// The people a message calls by name.
export function mentionedIn(body: string, members: readonly Person[]): string[] {
  const found = [...body.matchAll(mentionPattern(members))].map((match) => match[1].toLowerCase());
  if (found.includes(EVERYONE)) return members.map(({ userId }) => userId);
  return mentionNames(members)
    .filter(({ name }) => found.includes(name.toLowerCase()))
    .map(({ userId }) => userId);
}

// Only web addresses become links, so nobody can hide a script in one.
const LINK = /https?:\/\/[^\s<>"]+/gi;
const AFTER_LINK = /[.,;:!?)\]'’”]+$/;

// "(see https://example.com)" ends before the bracket, but
// "https://en.wikipedia.org/wiki/Mercury_(planet)" ends after it.
function linkIn(found: string): string {
  const link = found.replace(AFTER_LINK, "");
  const isBracketOpen = link.lastIndexOf("(") > link.lastIndexOf(")");
  return isBracketOpen && found[link.length] === ")" ? `${link})` : link;
}

export function messageParts(body: string, members: readonly Person[]): MessagePart[] {
  const parts: MessagePart[] = [];
  let end = 0;
  for (const match of body.matchAll(LINK)) {
    const href = linkIn(match[0]);
    if (!URL.canParse(href)) continue;
    parts.push(...withMentions(body.slice(end, match.index), members));
    parts.push({ type: "link", text: href, href });
    end = match.index + href.length;
  }
  return [...parts, ...withMentions(body.slice(end), members)];
}

function withMentions(text: string, members: readonly Person[]): MessagePart[] {
  const parts: MessagePart[] = [];
  let end = 0;
  for (const match of text.matchAll(mentionPattern(members))) {
    if (match.index > end) parts.push({ type: "text", text: text.slice(end, match.index) });
    parts.push({ type: "mention", text: match[0] });
    end = match.index + match[0].length;
  }
  if (end < text.length) parts.push({ type: "text", text: text.slice(end) });
  return parts;
}
