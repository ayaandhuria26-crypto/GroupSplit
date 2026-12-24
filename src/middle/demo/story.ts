import type { TaskSize } from "@/backend/tasks/queries";

// The made-up group that a demo visitor lands in: who they are and what they
// did besides writing. What they wrote is in files.ts. The numbers on their
// report are not written down anywhere, because the scoring works them out.
//
// Days are school days of the project, see calendar.ts. Times are in New York.

export type Person = "robin" | "hannah" | "mateo" | "owen";

export type When = [day: number, time: string];

// In the order they joined. Robin started the project, and is the visitor.
export const NAMES: Record<Person, string> = {
  robin: "Robin Ellis",
  hannah: "Hannah Brooks",
  mateo: "Mateo Silva",
  owen: "Owen Clarke",
};

export const PEOPLE = Object.keys(NAMES) as Person[];
export const VISITOR: Person = "robin";

export const PROJECT = { name: "Why cities get hotter", class_name: "Earth science", dueDay: 11 };

export const JOINED: Record<Person, When> = {
  robin: [1, "13:05"],
  hannah: [1, "13:08"],
  mateo: [1, "13:09"],
  owen: [1, "13:11"],
};

export type DemoTask = {
  title: string;
  description?: string;
  size: TaskSize;
  // Nobody has taken it yet when this is left out.
  owner?: Person;
  dueDay: number;
  added: When;
  finished?: When;
  // Everyone agreed to it, unless it says who.
  agreed?: Person[];
};

export const TASKS = {
  plan: { title: "Plan who does what", size: "S", owner: "robin", dueDay: 1, added: [1, "13:15"], finished: [1, "13:40"] },
  sources: {
    title: "Find sources we can trust",
    description: "At least three. Write down where each number comes from.",
    size: "S",
    owner: "hannah",
    dueDay: 2,
    added: [1, "13:16"],
    finished: [2, "15:52"],
  },
  island: { title: "Write what a heat island is", size: "M", owner: "hannah", dueDay: 3, added: [1, "13:17"], finished: [2, "15:40"] },
  hot: { title: "Write what makes a city hot", size: "M", owner: "hannah", dueDay: 4, added: [1, "13:18"], finished: [3, "15:28"] },
  table: {
    title: "Put the September measurements in a table",
    size: "M",
    owner: "mateo",
    dueDay: 4,
    added: [1, "13:19"],
    finished: [4, "16:10"],
  },
  tree: { title: "Write what a tree does", size: "M", owner: "owen", dueDay: 6, added: [1, "13:20"], finished: [8, "16:44"] },
  city: { title: "Write what a city can do", size: "M", owner: "robin", dueDay: 6, added: [1, "13:21"], finished: [6, "16:25"] },
  pictures: { title: "Take pictures for the slides", size: "S", owner: "owen", dueDay: 7, added: [1, "13:22"], finished: [7, "16:30"] },
  ending: { title: "Write the last part", size: "S", owner: "hannah", dueDay: 8, added: [1, "13:23"], finished: [7, "15:30"] },
  slides: { title: "Make the slides", size: "L", owner: "mateo", dueDay: 9, added: [1, "13:24"], finished: [9, "16:24"] },
  timing: {
    title: "Practice the talk and time it",
    description: "It has to stay under 8 minutes.",
    size: "S",
    owner: "mateo",
    dueDay: 9,
    added: [9, "15:10"],
    finished: [9, "17:02"],
    agreed: ["hannah", "mateo", "owen"],
  },
  check: {
    title: "Check the spelling and the list of sources",
    size: "S",
    owner: "robin",
    dueDay: 10,
    added: [8, "17:20"],
  },
  thermometers: { title: "Bring both thermometers to the talk", size: "S", dueDay: 11, added: [9, "17:05"] },
  handout: { title: "Print a one-page handout", size: "S", dueDay: 11, added: [9, "17:06"] },
} satisfies Record<string, DemoTask>;

export type TaskKey = keyof typeof TASKS;

// Owen was out sick, so Mateo took one of his tasks.
export const TAKEN_OVER: { task: TaskKey; from: Person; to: Person; when: When }[] = [
  { task: "table", from: "owen", to: "mateo", when: [4, "15:41"] },
];

export const DAYS_OFF: { person: Person; days: number[]; reason: string }[] = [
  { person: "owen", days: [4, 5], reason: "Sick" },
];

export const CHECKINS: { by: Person; when: When; did: string; blockers?: string }[] = [
  { by: "hannah", when: [2, "15:58"], did: "Wrote the first part of the report and the list of sources." },
  { by: "mateo", when: [2, "16:20"], did: "Wrote down how we measured." },
  { by: "robin", when: [2, "19:12"], did: "Explained how we picked the two streets." },
  { by: "hannah", when: [3, "15:31"], did: "Finished the part about roads, roofs and plants." },
  { by: "owen", when: [3, "16:52"], did: "Started the part about trees.", blockers: "It needs one more evening." },
  { by: "mateo", when: [4, "16:45"], did: "The table is done and the slides are started." },
  { by: "hannah", when: [7, "15:34"], did: "Cut the report down to two pages and wrote the last part." },
  { by: "owen", when: [8, "17:12"], did: "Finished the part about trees, and one slide." },
];

export const COMMENTS: { by: Person; when: When; task: TaskKey; body: string }[] = [
  { by: "hannah", when: [2, "15:54"], task: "sources", body: "The EPA has a page about heat islands and one about trees. Both have numbers we can use." },
  { by: "mateo", when: [4, "15:42"], task: "table", body: "Owen is out sick, so I’m doing the table today." },
  { by: "robin", when: [6, "16:24"], task: "city", body: "I wrote this in my notes app on the bus and pasted it in." },
  { by: "mateo", when: [6, "16:40"], task: "city", body: "It reads well. Can we keep it to four ideas?" },
  { by: "hannah", when: [7, "15:14"], task: "tree", body: "We were over two pages, so I took out the part about air conditioning. It’s good, so let’s say it in the talk." },
  { by: "owen", when: [8, "16:46"], task: "tree", body: "Good idea. The second half is in now." },
  { by: "mateo", when: [9, "17:03"], task: "timing", body: "7 minutes and 40 seconds, with pauses." },
];

// Everyone splits 100 points among the others. The visitor hasn't yet.
export const RATINGS: { by: Person; when: When; points: Partial<Record<Person, number>> }[] = [
  { by: "hannah", when: [9, "17:15"], points: { robin: 32, mateo: 44, owen: 24 } },
  { by: "mateo", when: [9, "17:21"], points: { robin: 30, hannah: 46, owen: 24 } },
  { by: "owen", when: [9, "18:02"], points: { robin: 30, hannah: 38, mateo: 32 } },
];

export const REPORT_COMMENT: { by: Person; when: When; body: string } = {
  by: "owen",
  when: [9, "18:09"],
  body: "The pictures in the slides are mine, but only words are counted. I was also out sick for two days, so the part about trees was late.",
};

// Says that the report looks right.
export const CONFIRMED_BY: Person = "mateo";
