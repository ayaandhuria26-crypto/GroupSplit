import type { Metadata } from "next";
import { LinkNotFoundPage } from "@/frontend/submission/teacher/LinkMessages";

export const metadata: Metadata = { title: "Link not found · GroupSplit" };

export default function NotFound() {
  return <LinkNotFoundPage />;
}
