import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock } from "@/frontend/shared/Placeholder";
import { sectionHeading } from "@/frontend/shared/styles";

export default function Loading() {
  return (
    <LoadingPage
      narrow
      title="Connectors"
      lead="Where your group’s work lives. Each one only sees the files you pick."
    >
      <PlaceholderBlock className="h-85 sm:h-51" />
      <h2 className={`mt-12 ${sectionHeading}`}>What GroupSplit can see</h2>
      <PlaceholderBlock className="mt-4 h-75 sm:h-36" />
    </LoadingPage>
  );
}
