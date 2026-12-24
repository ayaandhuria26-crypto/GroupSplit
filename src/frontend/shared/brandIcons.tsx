// Logos of the services GroupSplit connects to. They always sit next to the
// service's name, so screen readers skip them.

type IconProps = { className?: string };

export function GoogleDriveIcon({ className = "h-8 w-8" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 87.3 78" className={className}>
      <path fill="#0066da" d="m6.6 66.85 3.85 6.65c.8 1.4 1.95 2.5 3.3 3.3L27.5 53H0c0 1.55.4 3.1 1.2 4.5z" />
      <path fill="#00ac47" d="M43.65 25 29.9 1.2c-1.35.8-2.5 1.9-3.3 3.3l-25.4 44A9.06 9.06 0 0 0 0 53h27.5z" />
      <path fill="#ea4335" d="M73.55 76.8c1.35-.8 2.5-1.9 3.3-3.3l1.6-2.75L86.1 57.5c.8-1.4 1.2-2.95 1.2-4.5H59.8l5.85 11.5z" />
      <path fill="#00832d" d="M43.65 25 57.4 1.2C56.05.4 54.5 0 52.9 0H34.4c-1.6 0-3.15.45-4.5 1.2z" />
      <path fill="#2684fc" d="M59.8 53H27.5L13.75 76.8c1.35.8 2.9 1.2 4.5 1.2h50.8c1.6 0 3.15-.45 4.5-1.2z" />
      <path fill="#ffba00" d="m73.4 26.5-12.7-22c-.8-1.4-1.95-2.5-3.3-3.3L43.65 25 59.8 53h27.45c0-1.55-.4-3.1-1.2-4.5z" />
    </svg>
  );
}

export function GoogleDocsIcon({ className = "h-9" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="8 3 32 42" className={`w-auto shrink-0 ${className}`}>
      <path fill="#4285f4" d="M30 3H12a4 4 0 0 0-4 4v34a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4V13z" />
      <path fill="#a1c2fa" d="M30 3v7a3 3 0 0 0 3 3h7z" />
      <path fill="#fff" d="M15 21h18v2.5H15zm0 5.2h18v2.5H15zm0 5.2h18v2.5H15zm0 5.2h12v2.5H15z" />
    </svg>
  );
}

export function GoogleSlidesIcon({ className = "h-9" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="8 3 32 42" className={`w-auto shrink-0 ${className}`}>
      <path fill="#f4b400" d="M30 3H12a4 4 0 0 0-4 4v34a4 4 0 0 0 4 4h24a4 4 0 0 0 4-4V13z" />
      <path fill="#fbe19a" d="M30 3v7a3 3 0 0 0 3 3h7z" />
      <path fill="#fff" fillRule="evenodd" d="M15 21h18v16H15zm2.5 4v8h13v-8z" />
    </svg>
  );
}

export function GitHubIcon({ className = "h-7 w-7" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`fill-current ${className}`}>
      <path d="M12 .3a12 12 0 0 0-3.8 23.38c.6.12.83-.26.83-.57L9 21.07c-3.34.72-4.04-1.61-4.04-1.61-.55-1.39-1.34-1.76-1.34-1.76-1.08-.74.09-.73.09-.73 1.2.09 1.84 1.24 1.84 1.24 1.07 1.83 2.81 1.3 3.5 1 .1-.78.42-1.31.76-1.61-2.67-.3-5.47-1.33-5.47-5.93 0-1.31.47-2.38 1.24-3.22-.14-.3-.54-1.52.1-3.18 0 0 1-.32 3.3 1.23a11.5 11.5 0 0 1 6 0c2.28-1.55 3.29-1.23 3.29-1.23.64 1.66.24 2.88.12 3.18.77.84 1.23 1.91 1.23 3.22 0 4.61-2.81 5.63-5.48 5.92.42.36.81 1.1.81 2.22l-.01 3.29c0 .32.21.69.82.57A12 12 0 0 0 12 .3" />
    </svg>
  );
}

export function MicrosoftIcon({ className = "h-6 w-6" }: IconProps) {
  return (
    <svg aria-hidden="true" viewBox="0 0 23 23" className={className}>
      <path fill="#f25022" d="M1 1h10v10H1z" />
      <path fill="#7fba00" d="M12 1h10v10H12z" />
      <path fill="#00a4ef" d="M1 12h10v10H1z" />
      <path fill="#ffb900" d="M12 12h10v10H12z" />
    </svg>
  );
}
