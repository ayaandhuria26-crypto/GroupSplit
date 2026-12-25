import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock, PlaceholderText, PlaceholderTitle } from "@/frontend/shared/Placeholder";

export default function Loading() {
  return (
    <LoadingPage
      title={<PlaceholderTitle>Name of the project</PlaceholderTitle>}
      lead={<PlaceholderText>Due Friday, January 15. 4 of 8 tasks done.</PlaceholderText>}
      back={{ href: "/classes", label: "All classes" }}
    >
      <PlaceholderBlock className="h-18 sm:h-12" />
      <p className="display mt-16 text-3xl sm:text-4xl">
        <PlaceholderText>Who did what so far</PlaceholderText>
      </p>
      <PlaceholderBlock className="mt-6 h-24 sm:h-32" />
      <PlaceholderBlock className="mt-16 h-96" />
    </LoadingPage>
  );
}
