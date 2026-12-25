import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock } from "@/frontend/shared/Placeholder";
import { sectionHeading } from "@/frontend/shared/styles";

export default function Loading() {
  return (
    <LoadingPage
      title="Delete your account"
      lead="Nothing happens until you confirm at the bottom of this page."
      back={{ href: "/settings", label: "Your account" }}
    >
      <div className="grid max-w-4xl grid-cols-1 gap-12 md:grid-cols-2">
        <div>
          <h2 className={sectionHeading}>What goes</h2>
          <PlaceholderBlock className="mt-4 h-60" />
        </div>
        <div>
          <h2 className={sectionHeading}>What stays</h2>
          <PlaceholderBlock className="mt-4 h-112" />
        </div>
      </div>
    </LoadingPage>
  );
}
