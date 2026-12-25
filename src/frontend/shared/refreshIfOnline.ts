// Without a network, router.refresh() swaps the page for the browser's error
// screen. So first check that a tiny file from our own site arrives.
export async function refreshIfOnline(router: { refresh: () => void }) {
  const answer = await fetch("/icon-192.png", { method: "HEAD", cache: "no-store" }).catch(() => null);
  if (answer?.ok) router.refresh();
}
