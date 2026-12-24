import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { HELP_TOPICS } from "./helpTopics";
import { PRIVACY_SECTIONS } from "./privacySections";

// Every spot on each page that something can link to.
const IDS = {
  help: [...HELP_TOPICS, ...HELP_TOPICS.flatMap((topic) => topic.questions)].map(({ id }) => id),
  privacy: PRIVACY_SECTIONS.map(({ id }) => id),
};

// Every link like "/help#school" anywhere in the site's code.
const LINKS = readdirSync("src", { recursive: true, encoding: "utf8" })
  .filter((file) => file.endsWith(".tsx"))
  .flatMap((file) =>
    [...readFileSync(path.join("src", file), "utf8").matchAll(/"\/(help|privacy)#([^"]+)"/g)].map(([, page, id]) => ({
      file,
      page: page as keyof typeof IDS,
      id,
    })),
  );

describe("links to the help and privacy pages", () => {
  it.each(Object.entries(IDS))("gives everything on /%s its own address", (_page, ids) => {
    expect(new Set(ids).size).toBe(ids.length);
  });

  it("all point to a question or section that exists", () => {
    expect(LINKS.length).toBeGreaterThan(0);
    expect(LINKS.filter(({ page, id }) => !IDS[page].includes(id))).toEqual([]);
  });
});
