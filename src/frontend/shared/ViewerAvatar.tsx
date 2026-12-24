"use client";

import { Avatar } from "./Avatar";
import { ChevronDownIcon } from "./icons";
import { useViewerName } from "./rememberedNames";

// What the account menu's button shows. Loading pages use it without a name.
export function ViewerAvatar({ name }: { name?: string }) {
  const shown = useViewerName(name);

  return (
    <span className="flex items-center gap-1.5">
      {shown ? (
        <Avatar name={shown} color="[--person:#fff]" />
      ) : (
        <span className="h-9 w-9 shrink-0 rounded-full bg-current/10" />
      )}
      <ChevronDownIcon className="h-4 w-4 transition-transform group-open/menu:rotate-180" />
    </span>
  );
}
