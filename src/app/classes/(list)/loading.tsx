import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock, PlaceholderText, PlaceholderTitle } from "@/frontend/shared/Placeholder";

export default function Loading() {
  return (
    <LoadingPage
      title={<PlaceholderTitle>Your classes</PlaceholderTitle>}
      lead={<PlaceholderText>Every group that typed in one of your class codes.</PlaceholderText>}
    >
      <div className="grid grid-cols-1 gap-12 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <PlaceholderBlock className="h-42" />
        <PlaceholderBlock className="h-56" />
      </div>
    </LoadingPage>
  );
}
