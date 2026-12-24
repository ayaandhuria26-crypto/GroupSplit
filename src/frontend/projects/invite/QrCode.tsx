import { qrPath } from "./qr";

// Always dark on white, in dark mode too: many phones can't read it the other
// way round.
export function QrCode({ text, label, className }: { text: string; label: string; className?: string }) {
  const { size, path } = qrPath(text);

  return (
    <svg role="img" aria-label={label} viewBox={`0 0 ${size} ${size}`} shapeRendering="crispEdges" className={className}>
      <path fill="#fff" d={`M0 0h${size}v${size}H0z`} />
      <path fill="#17171a" d={path} />
    </svg>
  );
}
