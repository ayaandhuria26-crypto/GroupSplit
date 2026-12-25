// What a form says after it was sent. It's always on the page, because screen
// readers only read out changes in something that was there already.
export function FormStatus({ answer }: { answer: { ok: boolean; message: string; at: number } | null }) {
  return (
    <p role="status" className={`font-medium ${answer?.ok ? "text-good" : "text-bad"}`}>
      {answer && (
        <span key={answer.at} className="mt-3 block">
          {answer.message}
        </span>
      )}
    </p>
  );
}
