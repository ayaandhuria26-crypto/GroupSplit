"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { QrIcon } from "@/frontend/shared/icons";
import { textLink } from "@/frontend/shared/styles";

// The invite box only knows the code, so the project comes from the address.
export function ShowQrLink() {
  const { id } = useParams<{ id: string }>();

  return (
    <Link
      href={`/projects/${id}/invite`}
      transitionTypes={["forward"]}
      className={`${textLink} inline-flex min-h-11 w-fit items-center gap-2`}
    >
      <QrIcon />
      Show a QR code
    </Link>
  );
}
