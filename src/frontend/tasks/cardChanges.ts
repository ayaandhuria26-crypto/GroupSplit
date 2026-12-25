import { draw, ink, isStill } from "@/frontend/shared/motion/ink";

// Shows on the cards what a button has just changed.

type CardState = { status: string; owner: string; agreed: string };
export type CardStates = Map<string, CardState>;

// Cards are marked one after the other, all of them within about half a second.
const BETWEEN_CARDS_MS = 70;
const LAST_CARD_MS = 300;
const CIRCLE_MS = 180;

const NOBODY = "null";

function allCards(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>("[data-state]")];
}

function stateOf(card: HTMLElement): CardState {
  const [status, owner] = (card.dataset.state ?? "").split(" ");
  return { status, owner, agreed: card.dataset.agreed ?? "" };
}

// How every task is doing, by the id of its card.
export function cardStates(): CardStates {
  return new Map(allCards().map((card) => [card.id, stateOf(card)]));
}

export function showChanges(before: CardStates) {
  const changed = allCards().filter((card) => {
    const old = before.get(card.id);
    const now = stateOf(card);
    return !old || old.status !== now.status || old.owner !== now.owner || (now.agreed !== "" && old.agreed !== now.agreed);
  });
  const pause = Math.min(BETWEEN_CARDS_MS, LAST_CARD_MS / changed.length);

  changed.forEach((card, index) => {
    const old = before.get(card.id);
    const now = stateOf(card);
    const wait = index * pause;

    if (old && old.owner !== now.owner && now.owner !== NOBODY) {
      inkOwner(card, wait);
      if (changed.length > 1) deal(card, wait);
    } else if (old && old.status === now.status && old.owner === now.owner) {
      inkAgreement(card, now.agreed.split(" "), wait);
    } else if (old && now.status === "done" && now.owner !== NOBODY) {
      ink(card.querySelector("h4"));
    } else {
      flash(card);
    }
  });
}

// The new owner's ink fills the empty circle and runs on over the name.
function inkOwner(card: HTMLElement, wait: number) {
  if (isStill()) return;
  const [empty, filled] = card.querySelectorAll("[data-ink=circle] > *");
  empty.animate({ visibility: ["visible", "visible"] }, wait + CIRCLE_MS);
  draw(filled, { wait, time: CIRCLE_MS });
  ink(card.querySelector<HTMLElement>("[data-ink=name]"), { wait: wait + CIRCLE_MS - 40 });
}

// Your stroke, or everybody's next to each other once all have agreed. The tick in
// front of the words is drawn with them.
function inkAgreement(card: HTMLElement, people: string[], wait: number) {
  ink(card.querySelector<HTMLElement>("[data-ink=agreed]"), { people, wait });
  draw(card.querySelector("svg:has(+ [data-ink=agreed])"), { wait });
}

// A card that is handed to somebody comes up a little, like in a card game.
function deal(card: HTMLElement, wait: number) {
  if (isStill()) return;
  card.animate({ transform: ["none", "translateY(-5px)", "none"] }, { delay: wait, duration: 240, easing: "ease-in-out" });
}

// A few seconds of yellow, so the eye finds the card. Without movement it doesn't
// fade, it is just gone at the end.
export function flash(card: Element | null) {
  card?.animate([{ backgroundColor: "var(--highlight)" }, { backgroundColor: "var(--background)" }], {
    duration: 2500,
    easing: isStill() ? "step-end" : "ease-in",
  });
}
