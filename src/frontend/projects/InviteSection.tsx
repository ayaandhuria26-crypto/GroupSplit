import { CopyButton } from "./CopyButton";
import { ShareButton } from "./invite/ShareButton";
import { ShowQrLink } from "./invite/ShowQrLink";

export function InviteSection({ code, link }: { code: string; link: string }) {
  return (
    <section className="rounded-xl bg-surface p-5" aria-labelledby="invite-heading">
      <h2 id="invite-heading" className="scroll-mt-8 text-lg font-bold">
        Invite your group
      </h2>
      <p className="display mt-3 text-3xl tracking-wide">
        <span className="sr-only">Invite code </span>
        {code}
      </p>
      <p className="mt-3 truncate text-sm text-muted select-all" title={link}>
        {link}
      </p>
      <div className="mt-4 grid gap-2">
        <CopyButton value={link} label="Copy link" main />
        <div className="flex gap-2 *:flex-1">
          <CopyButton value={code} label="Copy code" />
          <ShareButton link={link} />
        </div>
        <ShowQrLink />
      </div>
    </section>
  );
}
