import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock, PlaceholderField } from "@/frontend/shared/Placeholder";

export default function Loading() {
  return (
    <LoadingPage
      narrow
      title="New project"
      lead="You can invite your group and add tasks right after this."
      back={{ href: "/projects", label: "All projects" }}
    >
      <div className="grid gap-7">
        <PlaceholderField label="Project name" />
        <PlaceholderField label="Class" />
        <PlaceholderField label="Due date" field="h-25" />
        <PlaceholderBlock className="h-24 sm:h-18" />
        <PlaceholderBlock className="h-12 sm:w-64" />
      </div>
    </LoadingPage>
  );
}
