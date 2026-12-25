"use client";

import { usePathname } from "next/navigation";
import { useRef, useState, type ComponentType } from "react";
import { QuestionIcon } from "@/frontend/shared/icons";
import type { Turn } from "./answers";
import type { AskPanelProps } from "./AskPanel";
import "./ask.css";

// Not before somebody is in, not on the teacher's page, and not over the box where
// the group writes its messages.
const WITHOUT = /^\/$|^\/(?:signin|join|t|offline)(?:\/|$)|\/chat$/;

const loadPanel = () => import("./AskPanel").then(({ AskPanel }) => AskPanel);

// The round button in the corner that opens the help chat. It stays on the page when
// another page opens, so the conversation does too. The chat itself is only loaded
// when somebody wants it.
export function AskButton() {
  const pathname = usePathname();
  const button = useRef<HTMLButtonElement>(null);
  const [Panel, setPanel] = useState<ComponentType<AskPanelProps> | null>(null);
  const [isOpen, setIsOpen] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);

  if (WITHOUT.test(pathname)) return null;

  async function open() {
    setIsOpen(true);
    const loaded = await loadPanel().catch(() => null);
    if (loaded) setPanel(() => loaded);
    else setIsOpen(false);
  }

  function close() {
    setIsOpen(false);
    button.current?.focus();
  }

  return (
    <>
      <button
        ref={button}
        type="button"
        aria-label="Ask the help AI"
        aria-expanded={isOpen}
        onPointerEnter={() => loadPanel().catch(() => null)}
        onClick={() => (isOpen ? close() : open())}
        className="ask-button fixed right-4 bottom-4 z-20 flex h-14 w-14 cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg sm:right-6 sm:bottom-6 print:hidden"
      >
        <QuestionIcon className="h-7 w-7" />
      </button>
      {isOpen && Panel && <Panel pathname={pathname} turns={turns} onTurn={(turn) => setTurns([...turns, turn])} onClose={close} />}
    </>
  );
}
