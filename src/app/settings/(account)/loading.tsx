import { LoadingPage } from "@/frontend/shared/LoadingPage";
import { PlaceholderBlock, PlaceholderField } from "@/frontend/shared/Placeholder";
import { SettingsSection } from "@/frontend/shared/SettingsSection";

export default function Loading() {
  return (
    <LoadingPage title="Your account" lead="What your group sees, what GroupSplit keeps, and how to delete it.">
      <div>
        <SettingsSection id="name-settings" title="Your name">
          <PlaceholderField label="The name your group sees" field="h-44 sm:h-23" />
        </SettingsSection>
        <SettingsSection id="drive" title="Google Drive">
          <PlaceholderBlock className="h-49 sm:h-19" />
        </SettingsSection>
        <SettingsSection id="notifications" title="Notifications">
          <PlaceholderBlock className="h-47 sm:h-35" />
        </SettingsSection>
      </div>
    </LoadingPage>
  );
}
