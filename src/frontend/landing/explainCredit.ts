import type { Credit } from "./credit";

// Says in plain words what a change did to Maya's text.
export function explainCredit(before: string, after: string, credits: Credit[]): { verdict: string; detail: string } {
  const total = credits.length;
  const added = credits.filter((credit) => credit === "added").length;
  const edited = credits.filter((credit) => credit === "edited").length;
  const mayas = total - added;

  if (total === 0) {
    return { verdict: "Nothing left to count.", detail: "Deleted words don\u2019t give anyone credit." };
  }

  if (onlyMoved(before, after)) {
    return added === 0
      ? { verdict: "Still Maya\u2019s.", detail: "Moving words around doesn\u2019t make them yours." }
      : {
          verdict: "You found a gap.",
          detail: `Moving just a few words still fools the rule. It counts ${added} of the ${total} as yours.`,
        };
  }

  if (added === total) {
    return { verdict: "Now it\u2019s yours.", detail: `You wrote ${total === 1 ? "the only word" : `all ${total} words`}.` };
  }

  if (added > 0) {
    const rest = mayas === 1 ? "The other one is still Maya\u2019s" : `The other ${mayas} are still Maya\u2019s`;
    return {
      verdict: added > mayas ? "Now it\u2019s mostly yours." : "Part of it is yours.",
      detail: `You wrote ${added} of the ${total} words. ${rest}${edited > 0 ? `, even the ${edited} you edited` : ""}.`,
    };
  }

  if (edited > 0) {
    return {
      verdict: "Still Maya\u2019s.",
      detail: edited === 1 ? "The word you changed counts as editing." : `The ${edited} words you changed count as editing.`,
    };
  }

  return before === after
    ? { verdict: `Maya wrote all ${total} words.`, detail: "Change something and see who gets the credit." }
    : { verdict: "Still Maya\u2019s.", detail: "You only took words out. That doesn\u2019t earn credit." };
}

// The same words in another order, ignoring capitals and punctuation.
function onlyMoved(before: string, after: string): boolean {
  const wordsIn = (text: string) => text.toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? [];
  const old = wordsIn(before);
  const now = wordsIn(after);
  return old.join(" ") !== now.join(" ") && old.sort().join(" ") === now.sort().join(" ");
}
