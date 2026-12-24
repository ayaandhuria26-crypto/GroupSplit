import { LoadingPage } from "@/frontend/shared/LoadingPage";

export default function Loading() {
  return (
    <LoadingPage
      narrow
      title="New project"
      lead="You can invite your group and add tasks right after this."
      back={{ href: "/projects", label: "All projects" }}
    />
  );
}
