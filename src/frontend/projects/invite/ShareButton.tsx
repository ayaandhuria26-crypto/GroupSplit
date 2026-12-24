"use client";

import { useEffect, useState } from "react";
import { ShareIcon } from "@/frontend/shared/icons";
import { secondaryButton } from "@/frontend/shared/styles";

// Opens the device's own share menu (Messages, AirDrop, mail...). Browsers
// without one don't get the button; "Copy link" is always next to it.
export function ShareButton({
  link,
  text = "Join our group project on GroupSplit",
}: {
  link: string;
  text?: string;
}) {
  const [supported, setSupported] = useState(false);
  useEffect(() => setSupported(typeof navigator.share === "function"), []);
  if (!supported) return null;

  async function share() {
    try {
      await navigator.share({ title: "GroupSplit", text, url: link });
    } catch (error) {
      const closedTheMenu = error instanceof DOMException && error.name === "AbortError";
      // Some browsers have the menu but refuse to open it.
      if (!closedTheMenu) setSupported(false);
    }
  }

  return (
    <button type="button" onClick={share} className={`${secondaryButton} text-sm`}>
      <ShareIcon className="h-4 w-4" />
      Share
    </button>
  );
}
