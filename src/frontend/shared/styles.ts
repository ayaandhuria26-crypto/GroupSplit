// Shared class lists so buttons and inputs look the same on every screen.

const button =
  "inline-flex cursor-pointer items-center justify-center gap-2 rounded-lg font-semibold transition-[background-color,opacity] " +
  "disabled:cursor-not-allowed disabled:opacity-60";

const large = "min-h-12 px-5 py-2.5";
const small = "min-h-11 px-4 py-2 text-sm";

const filled = "bg-primary text-primary-foreground hover:opacity-85";
const outlined = "border-2 border-current bg-transparent hover:bg-current/10";
const danger = "bg-[#c0261c] text-white hover:opacity-85";

export const primaryButton = `${button} ${large} ${filled}`;
export const secondaryButton = `${button} ${large} ${outlined}`;
export const smallPrimaryButton = `${button} ${small} ${filled}`;
export const smallButton = `${button} ${small} bg-surface hover:bg-border`;
// Only for the last step of something that can't be undone.
export const dangerButton = `${button} ${small} ${danger}`;

// One line in a Menu.
export const menuItem =
  "flex min-h-11 w-full cursor-pointer items-center rounded-lg px-3 py-2 text-left text-sm font-medium hover:bg-surface";

export const textLink = "font-semibold underline decoration-2 underline-offset-4 hover:decoration-4";

export const textInput =
  "min-h-12 w-full rounded-lg border-2 border-input bg-background px-3.5 py-2.5 text-base placeholder:text-muted " +
  "focus:border-foreground focus:outline-3 focus:outline-offset-0 focus:outline-brand aria-invalid:border-bad";

export const fieldLabel = "block font-semibold";
export const fieldError = "mt-1.5 text-sm font-medium text-bad";

export const sectionHeading = "display text-2xl";
