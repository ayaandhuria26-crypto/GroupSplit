"use client";

import { useSyncExternalStore } from "react";
import { sendMessageAction } from "@/middle/chat/actions";

// Messages that were sent but aren't in the chat yet. They are kept outside the
// page and in the tab's own storage, so nobody loses one by opening another
// conversation, by reloading, or by losing the connection.
//
// Each message gets its id here and not in the database. The database takes an id
// only once, so trying again never sends the same message twice.

export type WaitingMessage = {
  id: string;
  body: string;
  writtenAt: string;
  // Null while it is on its way.
  problem: string | null;
};

// Whose conversation it is. School computers are shared, so the person is part of it.
export type Conversation = { viewerId: string; projectId: string; taskId: string | null };

const NO_CONTACT = "Check your internet connection.";
const INTERRUPTED = "The page was closed before it went out.";

const NONE: WaitingMessage[] = [];
const lists = new Map<string, WaitingMessage[]>();
const listeners = new Set<() => void>();

const placeOf = ({ viewerId, projectId, taskId }: Conversation, what: "draft" | "unsent") =>
  `chat-${what}-${viewerId}-${taskId ?? projectId}`;

export function useWaiting(conversation: Conversation): WaitingMessage[] {
  const place = placeOf(conversation, "unsent");
  return useSyncExternalStore(listen, () => waitingAt(place), () => NONE);
}

function listen(onChange: () => void) {
  listeners.add(onChange);
  return () => {
    listeners.delete(onChange);
  };
}

function waitingAt(place: string): WaitingMessage[] {
  if (!lists.has(place)) {
    const stored = JSON.parse(readTab(place) || "[]") as WaitingMessage[];
    lists.set(place, stored.map((message) => ({ ...message, problem: message.problem ?? INTERRUPTED })));
  }
  return lists.get(place)!;
}

function change(place: string, update: (list: WaitingMessage[]) => WaitingMessage[]) {
  const list = update(waitingAt(place));
  lists.set(place, list);
  writeTab(place, list.length > 0 ? JSON.stringify(list) : "");
  listeners.forEach((onChange) => onChange());
}

export function writeMessage(conversation: Conversation, body: string) {
  return send(conversation, { id: crypto.randomUUID(), body, writtenAt: new Date().toISOString(), problem: null });
}

export function tryAgain(conversation: Conversation, message: WaitingMessage) {
  return send(conversation, { ...message, problem: null });
}

async function send(conversation: Conversation, message: WaitingMessage) {
  const place = placeOf(conversation, "unsent");
  change(place, (list) => [...list.filter(({ id }) => id !== message.id), message]);

  const form = new FormData();
  form.set("projectId", conversation.projectId);
  if (conversation.taskId) form.set("taskId", conversation.taskId);
  form.set("messageId", message.id);
  form.set("body", message.body);
  const answer = await sendMessageAction(null, form).catch(() => null);

  // One that was sent stays here until the chat itself shows it (see forget).
  if (answer?.ok) return;
  const problem = answer?.message ?? NO_CONTACT;
  change(place, (list) => list.map((other) => (other.id === message.id ? { ...other, problem } : other)));
}

export function forget(conversation: Conversation, ids: readonly string[]) {
  change(placeOf(conversation, "unsent"), (list) => list.filter(({ id }) => !ids.includes(id)));
}

// What someone has typed but not sent yet.
export const readDraft = (conversation: Conversation) => readTab(placeOf(conversation, "draft"));
export const saveDraft = (conversation: Conversation, text: string) => writeTab(placeOf(conversation, "draft"), text);

// A browser can refuse to store anything. Then things are kept only as long as
// the page is open.
function readTab(place: string): string {
  try {
    return sessionStorage.getItem(place) ?? "";
  } catch {
    return "";
  }
}

function writeTab(place: string, text: string) {
  try {
    if (text) sessionStorage.setItem(place, text);
    else sessionStorage.removeItem(place);
  } catch {
    // Nothing to do about it.
  }
}
