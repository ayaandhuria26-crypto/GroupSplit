import { secondaryButton } from "@/frontend/shared/styles";

// A plain form post: the answer is a file, so the browser saves it and the
// page stays where it is.
export function DownloadDataForm() {
  return (
    <form action="/settings/download" method="post">
      <button type="submit" className={secondaryButton}>
        Download my data
      </button>
      <p className="mt-2 text-sm text-muted">
        One file with only your own data. Your teammates aren&rsquo;t in it. It opens in any text editor.
      </p>
    </form>
  );
}
