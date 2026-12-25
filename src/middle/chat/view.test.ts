import { describe, expect, it } from "vitest";
import type { Message } from "@/backend/chat/queries";
import { unreadItems } from "./unread";
import { conversations, messageViews } from "./view";

const members = [
  { userId: "me", name: "Maya Lopez" },
  { userId: "leo", name: "Leo Park" },
  { userId: "sam", name: "Sam Reed" },
];

function message(id: string, changes: Partial<Message> = {}): Message {
  return { id, taskId: null, senderId: "leo", body: id, sentAt: "2027-01-12T20:00:00Z", seenBy: [], ...changes };
}

describe("messageViews", () => {
  it("says who has seen the newest message of one's own, and only that one", () => {
    const seen = (seenBy: string[]) =>
      messageViews([message("old", { senderId: "me" }), message("new", { senderId: "me", seenBy })], members, "me").map((view) => view.seen);
    expect(seen([])).toEqual([null, "Not seen yet"]);
    expect(seen(["leo"])).toEqual([null, "Seen by Leo"]);
    expect(seen(["leo", "sam"])).toEqual([null, "Seen by everyone"]);
    // Someone who left the group since then doesn't count.
    expect(seen(["gone"])).toEqual([null, "Not seen yet"]);
  });

  it("marks what the viewer hasn't seen yet, but never their own", () => {
    const messages = [message("seen", { seenBy: ["me"] }), message("own", { senderId: "me" }), message("new", { seenBy: ["sam"] })];
    expect(messageViews(messages, members, "me").map(({ id, isNew }) => [id, isNew])).toEqual([
      ["seen", false],
      ["own", false],
      ["new", true],
    ]);
  });

  it("hides the name of someone who left", () => {
    const views = messageViews([message("a", { senderId: null }), message("b", { senderId: "gone" })], members, "me");
    expect(views.map(({ name, index }) => [name, index])).toEqual([
      ["Former member", -1],
      ["Former member", -1],
    ]);
  });
});

describe("conversations", () => {
  it("lists the group first, then tasks with comments, and the open one", () => {
    const tasks = [
      { id: "t1", title: "Slides" },
      { id: "t2", title: "Sources" },
      { id: "t3", title: "Quiet" },
    ];
    expect(conversations(tasks, new Map([["t1", 2]]), [message("a"), message("b", { taskId: "t1" })], "t2")).toEqual([
      { taskId: null, title: "Whole group", unread: 1 },
      { taskId: "t1", title: "Slides", unread: 1 },
      { taskId: "t2", title: "Sources", unread: 0 },
    ]);
  });
});

describe("unreadItems", () => {
  const tasks = [{ id: "t1", title: "Slides" }];
  const items = (unread: Message[]) => unreadItems("p", unread, tasks, members, "me");

  it("is empty without new messages", () => {
    expect(items([])).toEqual([]);
  });

  it("has one line for each conversation, with its newest message", () => {
    expect(items([message("newest"), message("older"), message("c", { taskId: "t1", senderId: "sam" })])).toEqual([
      { title: "2 new messages in the chat", detail: "Leo: newest", href: "/projects/p/chat" },
      { title: "1 new comment on “Slides”", detail: "Sam: c", href: "/projects/p/chat?task=t1" },
    ]);
  });

  it("starts with the message that calls you by name, and doesn't list that chat twice", () => {
    expect(items([message("newest"), message("m", { body: "@Maya  can you\nlook?" })])).toEqual([
      { title: "Leo mentioned you", detail: "@Maya can you look?", href: "/projects/p/chat" },
    ]);
  });

  it("cuts long messages", () => {
    expect(items([message("x", { body: "word ".repeat(100) })])[0].detail.length).toBeLessThan(105);
  });
});
