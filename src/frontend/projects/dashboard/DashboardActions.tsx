import Link from "next/link";
import { PlusIcon } from "@/frontend/shared/icons";
import { primaryButton, secondaryButton } from "@/frontend/shared/styles";

export function DashboardActions() {
  return (
    <>
      <Link href="/projects/new" transitionTypes={["forward"]} className={primaryButton}>
        <PlusIcon />
        New project
      </Link>
      <Link href="/join" transitionTypes={["forward"]} className={secondaryButton}>
        Join with a code
      </Link>
    </>
  );
}
