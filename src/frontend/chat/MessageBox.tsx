"use client";

import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent, type MouseEvent } from "react";
import { MESSAGE_MAX } from "@/middle/chat/messages";
import { primaryButton, smallButton, textInput } from "@/frontend/shared/styles";
import { readDraft, saveDraft, type Conversation } from "./outbox";

export function MessageBox({
  conversation,
  names,
  onSend,
}: {
  conversation: Conversation;
  names: string[];
  onSend: (body: string) => void;
}) {
  const box = useRef<HTMLTextAreaElement>(null);
  const [tooMany, setTooMany] = useState(0);
  const label = conversation.taskId ? "Your comment" : "Your message";

  // What they had started to write before they left. The page makes a new box for
  // every conversation, so this is needed only once.
  useEffect(() => {
    const input = box.current!;
    if (input.value === "") input.value = readDraft(conversation);
    fitHeight(input);
  }, []);

  function changed() {
    const input = box.current!;
    saveDraft(conversation, input.value);
    fitHeight(input);
    setTooMany(Math.max(0, input.value.trim().length - MESSAGE_MAX));
  }

  function send(event: FormEvent) {
    event.preventDefault();
    const input = box.current!;
    const body = input.value.trim();
    input.focus({ preventScroll: true });
    if (body === "" || body.length > MESSAGE_MAX) return;
    onSend(body);
    input.value = "";
    changed();
  }

  // On a phone, Enter starts a new line, like in other chats there.
  function sendOnEnter(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key !== "Enter" || event.shiftKey || event.nativeEvent.isComposing) return;
    if (!window.matchMedia("(pointer: fine)").matches) return;
    event.preventDefault();
    event.currentTarget.form?.requestSubmit();
  }

  // An @ that is there already, maybe with the first letters, belongs to the name.
  function callByName(name: string) {
    const input = box.current!;
    const before = input.value.slice(0, input.selectionStart);
    const start = before.search(/@[^\s@]*$/);
    const from = start === -1 ? before.length : start;
    const space = from === 0 || /\s/.test(before[from - 1]) ? "" : " ";
    input.setRangeText(`${space}@${name} `, from, input.selectionEnd, "end");
    input.focus();
    changed();
  }

  return (
    <form onSubmit={send} noValidate className="message-box mt-2">
      <div className="flex min-h-11 items-center gap-x-6">
        <p id="chat-readers" className="readers text-sm text-muted">
          Only your group can read this, not your teacher.
        </p>
        <div className="names flex min-w-0 gap-1.5 overflow-x-auto py-1 [scrollbar-width:none] sm:ml-auto">
          {names.map((name) => (
            <button
              key={name}
              type="button"
              onMouseDown={keepKeyboard}
              onClick={() => callByName(name)}
              className={`${smallButton} shrink-0 px-3`}
            >
              @{name}
            </button>
          ))}
        </div>
      </div>
      <div className="mt-1 flex items-end gap-2">
        <label htmlFor="chat-message" className="sr-only">
          {label}
        </label>
        <textarea
          ref={box}
          id="chat-message"
          rows={1}
          placeholder={label}
          onInput={changed}
          onKeyDown={sendOnEnter}
          aria-invalid={tooMany > 0 || undefined}
          aria-describedby={tooMany > 0 ? "chat-too-long" : "chat-readers"}
          className={`field-sizing-content max-h-40 resize-none ${textInput}`}
        />
        <button type="submit" onMouseDown={keepKeyboard} className={`${primaryButton} shrink-0`}>
          Send
        </button>
      </div>
      <p id="chat-too-long" role="alert" className="text-sm font-semibold text-bad not-empty:mt-1.5">
        {tooMany > 0 && `That’s ${tooMany.toLocaleString("en-US")} ${tooMany === 1 ? "character" : "characters"} too long.`}
      </p>
    </form>
  );
}

// Pressing a button would take the focus from the text, and a phone would put its
// keyboard away.
function keepKeyboard(event: MouseEvent) {
  event.preventDefault();
}

// For browsers that don't know field-sizing, which makes a box as tall as its text.
function fitHeight(input: HTMLTextAreaElement) {
  if (CSS.supports("field-sizing", "content")) return;
  input.style.height = "auto";
  input.style.height = `${input.scrollHeight + input.offsetHeight - input.clientHeight}px`;
}
