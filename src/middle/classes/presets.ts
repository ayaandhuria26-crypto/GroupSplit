import type { Weights } from "@/backend/classes/queries";

// The ways a teacher can let the work count (SPEC section 6). Students see the
// weights in their report.
export type Preset = { id: string; name: string; about: string; weights: Weights };

export const PRESETS: readonly Preset[] = [
  {
    id: "balanced",
    name: "Balanced",
    about: "What is in the final files counts the most, then the tasks. This is what groups without a class use.",
    weights: { content: 35, tasks: 30, peer: 20, activity: 10, communication: 5 },
  },
  {
    id: "final",
    name: "Final product",
    about: "Half of it is what is in the final files.",
    weights: { content: 50, tasks: 25, peer: 15, activity: 5, communication: 5 },
  },
  {
    id: "effort",
    name: "Effort and teamwork",
    about: "Working on more days and answering the group count for more than usual.",
    weights: { content: 20, tasks: 30, peer: 20, activity: 15, communication: 15 },
  },
  {
    id: "peer",
    name: "What teammates say",
    about: "Almost half of it is how teammates split 100 points between each other.",
    weights: { content: 20, tasks: 20, peer: 45, activity: 10, communication: 5 },
  },
];

export function findPreset(id: string): Preset | undefined {
  return PRESETS.find((preset) => preset.id === id);
}

export function presetOf(weights: Weights | null): Preset {
  const isSame = (preset: Preset) =>
    weights !== null && Object.entries(preset.weights).every(([signal, weight]) => weights[signal as keyof Weights] === weight);
  return PRESETS.find(isSame) ?? PRESETS[0];
}
