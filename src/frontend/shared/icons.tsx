import type { ReactNode } from "react";

// Small line icons. Each one sits beside its own text label.
function Icon({ children, className = "h-5 w-5" }: { children: ReactNode; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.25"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={`shrink-0 ${className}`}
    >
      {children}
    </svg>
  );
}

type IconProps = { className?: string };

export const PlusIcon = (props: IconProps) => <Icon {...props}><path d="M12 5v14M5 12h14" /></Icon>;
export const CheckIcon = (props: IconProps) => <Icon {...props}><path className="tick" d="m5 12.5 4.5 4.5L19 7.5" /></Icon>;
export const ArrowLeftIcon = (props: IconProps) => <Icon {...props}><path d="M19 12H5m6-6-6 6 6 6" /></Icon>;
export const ArrowRightIcon = (props: IconProps) => <Icon {...props}><path d="M5 12h14m-6-6 6 6-6 6" /></Icon>;
export const ChevronDownIcon = (props: IconProps) => <Icon {...props}><path d="m6 9 6 6 6-6" /></Icon>;
export const DotsIcon = (props: IconProps) => <Icon {...props}><path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.5" /></Icon>;
export const CalendarIcon = (props: IconProps) => <Icon {...props}><path d="M4 6h16v14H4zM4 10.5h16M8.5 3.5V8M15.5 3.5V8" /></Icon>;
export const CopyIcon = (props: IconProps) => <Icon {...props}><path d="M9 9h11v11H9zM5 15H4V4h11v1" /></Icon>;
export const WarningIcon = (props: IconProps) => <Icon {...props}><path d="M12 4 2.5 20h19zM12 10v4.5M12 17.2v.01" /></Icon>;
export const QrIcon = (props: IconProps) => <Icon {...props}><path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM20 14v.01M20 20v.01M14 20h2" /></Icon>;
export const ShareIcon = (props: IconProps) => <Icon {...props}><path d="M12 15V3.5M8 7l4-3.5L16 7M5 11v9h14v-9" /></Icon>;
export const QuestionIcon = (props: IconProps) => <Icon {...props}><path d="M4 4.5h16v12h-8L7.5 20v-3.5H4zM9.8 8.6a2.3 2.3 0 1 1 3.3 2c-.7.4-1.1.7-1.1 1.4m0 1.9h.01" /></Icon>;
export const CloseIcon = (props: IconProps) => <Icon {...props}><path d="m6 6 12 12M18 6 6 18" /></Icon>;
