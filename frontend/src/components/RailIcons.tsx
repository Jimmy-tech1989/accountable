import type { ReactNode } from "react";

/** The Pipeline and Orgs icons as drawn in mockup C, sized like the lucide icons beside them. */
type Props = { size?: number; strokeWidth?: number };

function Svg({ size = 22, strokeWidth = 1.8, children }: Props & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      aria-hidden
    >
      {children}
    </svg>
  );
}

export function PipelineIcon(props: Props) {
  return (
    <Svg {...props}>
      <rect x="3" y="4" width="5" height="16" rx="1" />
      <rect x="10" y="4" width="5" height="10" rx="1" />
      <rect x="17" y="4" width="4" height="6" rx="1" />
    </Svg>
  );
}

export function OrgsIcon(props: Props) {
  return (
    <Svg {...props}>
      <path d="M4 21V5l8-3v19M12 9h8v12M8 8v.01M8 12v.01M8 16v.01M16 13v.01M16 17v.01M2 21h20" />
    </Svg>
  );
}
