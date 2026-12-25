import type { Metadata } from "next";
import { AccountPage } from "@/frontend/account/AccountPage";
import { loadAccount } from "@/middle/account/service";

export const metadata: Metadata = { title: "Your account · GroupSplit" };

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  const account = await loadAccount();
  const { download } = await searchParams;

  return <AccountPage account={account} downloadFailed={download === "failed"} />;
}
