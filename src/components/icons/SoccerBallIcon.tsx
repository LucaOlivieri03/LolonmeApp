import type { SVGProps } from "react";

export function SoccerBallIcon(props: SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      {...props}
    >
      <circle cx="12" cy="12" r="10" />
      <polygon points="12 7.5 16.2 10.5 14.6 15.5 9.4 15.5 7.8 10.5" />
      <line x1="12" y1="2" x2="12" y2="7.5" />
      <line x1="21.5" y1="9" x2="16.2" y2="10.5" />
      <line x1="17.8" y1="20.1" x2="14.6" y2="15.5" />
      <line x1="6.2" y1="20.1" x2="9.4" y2="15.5" />
      <line x1="2.5" y1="9" x2="7.8" y2="10.5" />
    </svg>
  );
}
