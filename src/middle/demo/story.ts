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

// The group is looking for a time to meet, and the visitor hasn't answered yet.
// The hours are for the first, second and third day.
export const MEETING: { by: Person; topic: string; when: When; days: 3; from: number; until: number; free: Partial<Record<Person, number[][]>> } = {
  by: "hannah",
  topic: "Practice the talk once more",
  when: [9, "17:22"],
  days: 3,
  from: 15,
  until: 20,
  free: {
    hannah: [[15, 16, 17], [16, 17], [15, 16]],
    mateo: [[17, 18, 19], [16], []],
    owen: [[16, 17, 18], [15, 16, 17, 18], [16]],
  },
};

export const BUSY: { person: Person; note: string; until: number } = {
  person: "mateo",
  note: "Basketball finals. I read messages in the evening.",
  until: 11,
};

// Waits for the visitor to say if it's true. File 2 is the talk.
export const TOGETHER: { by: Person; with: Person; day: number; file: number }[] = [
  { by: "mateo", with: "robin", day: 9, file: 2 },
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

// Without a task it is a message to the whole group. Oldest first.
export const COMMENTS: { by: Person; when: When; task: TaskKey | null; body: string }[] = [
  { by: "robin", when: [1, "13:26"], task: null, body: "I added the tasks. @everyone please check the sizes and agree if they look right." },
  { by: "hannah", when: [1, "13:31"], task: null, body: "Looks fair to me. I’ll start with the sources." },
  { by: "mateo", when: [1, "13:33"], task: null, body: "Same. I can make the slides when the report is almost done." },
  { by: "hannah", when: [2, "15:54"], task: "sources", body: "The EPA has a page about heat islands and one about trees. Both have numbers we can use." },
  { by: "mateo", when: [2, "16:24"], task: null, body: "I found the paper with our September numbers. It was in my gym bag the whole time." },
  { by: "owen", when: [4, "08:12"], task: null, body: "Sorry, I’m sick and have to stay home today. I can’t do the table." },
  { by: "hannah", when: [4, "12:20"], task: null, body: "No problem, get better first." },
  { by: "mateo", when: [4, "15:42"], task: "table", body: "Owen is out sick, so I’m doing the table today." },
  { by: "robin", when: [4, "15:50"], task: null, body: "Thanks, Mateo. I’ll do one of your slides for that." },
  { by: "owen", when: [6, "08:05"], task: null, body: "I’m back. The part about trees will be done this week." },
  { by: "robin", when: [6, "16:24"], task: "city", body: "I wrote this in my notes app on the bus and pasted it in." },
  { by: "mateo", when: [6, "16:40"], task: "city", body: "It reads well. Can we keep it to four ideas?" },
  { by: "hannah", when: [7, "15:14"], task: "tree", body: "We were over two pages, so I took out the part about air conditioning. It’s good, so let’s say it in the talk." },
  { by: "owen", when: [7, "16:32"], task: null, body: "My pictures of both streets are in the slides now." },
  { by: "owen", when: [8, "16:46"], task: "tree", body: "Good idea. The second half is in now." },
  { by: "hannah", when: [8, "17:21"], task: null, body: "The report is almost done. @Robin can you check the spelling and the sources at the end?" },
  { by: "robin", when: [8, "17:40"], task: null, body: "Sure." },
  { by: "mateo", when: [9, "17:03"], task: "timing", body: "7 minutes and 40 seconds, with pauses." },
  { by: "hannah", when: [9, "17:20"], task: null, body: "@Robin can you rate the group and say if the report looks right? Then we can turn it in." },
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
