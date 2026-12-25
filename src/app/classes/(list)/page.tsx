import type { Metadata } from "next";
import { ClassesPage } from "@/frontend/classes/ClassesPage";
import { loadClassesPage } from "@/middle/classes/load";

export const metadata: Metadata = { title: "Classes · GroupSplit" };

export default async function Page() {
  return <ClassesPage data={await loadClassesPage()} />;
}
