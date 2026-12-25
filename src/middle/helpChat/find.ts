// The small AI behind the help chat. It finds the help answer that fits a question.
//
// Everybody asks in their own words, so it learned from questions.ts how people ask
// for each answer. For a new question it compares the words, and a word that belongs
// to few answers counts more than one that is everywhere: "reconnect" says more than
// "project". This is called TF-IDF. It runs in the browser, so nothing is sent
// anywhere, and it can only give answers that a person wrote.

export type Match = { id: string; score: number };
export type Found = { matches: Match[]; because: string[] };

type Weights = Map<string, number>;

// Words that mean the same here.
const SAME: Record<string, string> = {
  teammate: "teammates partner partners friend friends member members somebody someone he she him her others people person mate",
  doc: "docs document documents file files essay",
  submit: "turn turning turned hand send",
  percent: "percentage percentages share number numbers score amount",
  remove: "delete erase kick",
  see: "read look view know show watch find",
  internet: "wifi connection online offline",
  phone: "iphone android mobile",
  write: "type typed typing wrote written writing words text",
  picture: "pictures photo photos image images",
  copy: "paste pasted copied",
  join: "invite add",
  chat: "message messages",
  stop: "end quit off",
  due: "deadline",
  ai: "chatgpt gpt gemini bot robot",
};
const MEANING = new Map(Object.entries(SAME).flatMap(([meaning, words]) => words.split(" ").map((word) => [word, meaning])));
// The people in the examples.
export const NAMES = new Set(["leo", "maya", "sam"]);

export function learnQuestions(examples: Record<string, string[]>): (question: string) => Found {
  const ids = Object.keys(examples);
  // A word it has never seen may be a name, so it counts like the names in the examples.
  // Then "What is Mateo doing" asks the same as "What is Leo doing".
  const known = new Set(ids.flatMap((id) => examples[id].flatMap(wordsIn)).map(rootOf));
  const cluesIn = (text: string) =>
    cluesOf(wordsIn(text).map((word) => (NAMES.has(word) || !known.has(rootOf(word)) ? "?" : word)));
  const clues = new Map(ids.map((id) => [id, examples[id].map(cluesIn)]));

  // In how many answers a clue is. The fewer, the more it says.
  const answersWith = new Map<string, number>();
  for (const id of ids) {
    for (const clue of new Set(clues.get(id)?.flat())) answersWith.set(clue, (answersWith.get(clue) ?? 0) + 1);
  }
  const rarity = (clue: string) => Math.log((ids.length + 1) / ((answersWith.get(clue) ?? 0) + 1));

  // How much each clue counts, so that long and short questions weigh the same.
  const weigh = (found: string[]): Weights => {
    const weights: Weights = new Map();
    for (const clue of found) weights.set(clue, (weights.get(clue) ?? 0) + rarity(clue));
    return evenOut(weights);
  };
  // What a typical question for each answer looks like.
  const typical = new Map(
    ids.map((id) => {
      const sum: Weights = new Map();
      for (const question of clues.get(id) ?? []) {
        for (const [clue, weight] of weigh(question)) sum.set(clue, (sum.get(clue) ?? 0) + weight);
      }
      return [id, evenOut(sum)];
    }),
  );

  return (question) => {
    const asked = weigh(cluesIn(question));
    const score = (id: string) => [...asked].reduce((sum, [clue, weight]) => sum + weight * (typical.get(id)?.get(clue) ?? 0), 0);
    const matches = ids
      .map((id) => ({ id, score: score(id) }))
      .filter((match) => match.score > 0)
      .sort((a, b) => b.score - a.score);

    // The two words that spoke most for the best answer.
    const best = typical.get(matches[0]?.id);
    const pull = (word: string) =>
      cluesIn(word).reduce((sum, clue) => sum + (asked.get(clue) ?? 0) * (best?.get(clue) ?? 0), 0);
    const because = wordsIn(question)
      .filter((word, index, all) => all.indexOf(word) === index && pull(word) > 0.02)
      .sort((a, b) => pull(b) - pull(a))
      .slice(0, 2);
    return { matches, because };
  };
}

// Without a polite start: "Can you split the work?" asks the same as "split the work".
export function wordsIn(text: string): string[] {
  const simple = text.slice(0, 300).toLowerCase().replace(/['’-]/g, "").replace(/%/g, " percent").trim();
  return simple.replace(/^(?:please |(?:can|could|will) you (?:please )?)(?=.)/, "").match(/[\p{L}\d]+/gu) ?? [];
}

// Every word, what it means, and every two words in a row.
function cluesOf(words: string[]): string[] {
  const meanings = words.map((word) => rootOf(MEANING.get(word) ?? word));
  return [
    ...words.filter((word) => word !== "?").map(rootOf),
    ...meanings.filter((meaning) => meaning !== "?").map((meaning) => `=${meaning}`),
    ...meanings.slice(1).map((meaning, index) => `${meanings[index]} ${meaning}`),
  ];
}

// "Reconnecting" and "reconnect" are the same word.
export function rootOf(word: string): string {
  return word.replace(/(?<=.{3})(?:ing|ed|es|e|s)$/, "");
}

function evenOut(weights: Weights): Weights {
  const length = Math.hypot(...weights.values()) || 1;
  return new Map([...weights].map(([clue, weight]) => [clue, weight / length]));
}
