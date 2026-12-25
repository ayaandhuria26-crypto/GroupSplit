import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock, PlaceholderList, PlaceholderText, PlaceholderTitle } from "@/frontend/shared/Placeholder";
import { sectionHeading } from "@/frontend/shared/styles";

export default function Loading() {
  return (
    <LoadingPage
      title={<PlaceholderTitle>US History</PlaceholderTitle>}
      lead={<PlaceholderText>1 of 4 groups turned in.</PlaceholderText>}
      back={{ href: "/classes", label: "All classes" }}
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div>
          <h2 className={sectionHeading}>Groups</h2>
          <PlaceholderList rows={3} row="h-50 sm:h-37" className="mt-3" />
        </div>
        <PlaceholderBlock className="h-40 max-lg:row-start-1" />
      </div>
    </LoadingPage>
  );
}
