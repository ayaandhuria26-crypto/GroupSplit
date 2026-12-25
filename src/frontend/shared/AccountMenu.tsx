import Link from "next/link";
import { FeedbackLink } from "@/frontend/feedback/FeedbackLink";
import { InstallAppItem } from "./InstallAppItem";
import { Menu } from "./Menu";
import { NavLinks } from "./NavLinks";
import { menuItem } from "./styles";
import { SignOutForm } from "./SignOutForm";
import { ViewerAvatar } from "./ViewerAvatar";

export function AccountMenu({ name }: { name: string }) {
  return (
    <div className="ml-auto">
      <Menu label={`Account menu for ${name}`} trigger={<ViewerAvatar name={name} />}>
        <p className="px-3 py-2 text-sm break-words text-muted">{name}</p>
        <Link href="/settings" className={menuItem}>
          Your account
        </Link>
        <Link href="/classes" className={menuItem}>
          Classes
        </Link>
        <Link href="/help" className={menuItem}>
          Help
        </Link>
        <FeedbackLink className={menuItem} />
        <InstallAppItem />
        <SignOutForm>
          <button type="submit" className={menuItem}>
            Sign out
          </button>
        </SignOutForm>
      </Menu>
    </div>
  );
}

// The same header before we know who is signed in.
export function LoadingNav() {
  return (
    <>
      <NavLinks />
      <div className="ml-auto flex min-h-11 items-center">
        <ViewerAvatar />
      </div>
    </>
  );
}
