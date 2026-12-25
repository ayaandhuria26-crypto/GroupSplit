import { OverviewLoading } from "@/frontend/shared/ProjectLoading";

// A loading page also covers every page in the folders below it. So this page has
// a folder of its own. The brackets keep the folder's name out of the address.
export default function Loading() {
  return <OverviewLoading />;
}
