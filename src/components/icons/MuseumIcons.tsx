import type { SVGProps } from 'react';

type IconProps = SVGProps<SVGSVGElement> & {
  className?: string;
};

const baseProps = {
  viewBox: '0 0 24 24',
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 1.6,
  strokeLinecap: 'square' as const,
  strokeLinejoin: 'miter' as const,
  'aria-hidden': true as const,
};

export function FloorPlanIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <rect x="3" y="4" width="18" height="16" />
      <path d="M9 4v16M15 11h6M9 12h3" />
    </svg>
  );
}

export function ArchwayIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M4 20V11a8 8 0 0 1 16 0v9" />
      <path d="M8 20v-8a4 4 0 0 1 8 0v8" />
      <path d="M2 20h20" />
    </svg>
  );
}

export function FrameIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <rect x="3" y="4" width="18" height="16" />
      <rect x="6.5" y="7.5" width="11" height="9" />
    </svg>
  );
}

export function ArrowPrevIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M15 6l-6 6 6 6" />
    </svg>
  );
}

export function ArrowNextIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M9 6l6 6-6 6" />
    </svg>
  );
}

export function ArrowUpIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M6 15l6-6 6 6" />
    </svg>
  );
}

export function ArrowDownIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M6 9l6 6 6-6" />
    </svg>
  );
}

export function CloseIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

export function ZoomInIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5M11 8v6M8 11h6" />
    </svg>
  );
}

export function ZoomOutIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="M16 16l4.5 4.5M8 11h6" />
    </svg>
  );
}

export function PauseIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M8 5v14M16 5v14" />
    </svg>
  );
}

export function PlayIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M7 5l12 7-12 7V5z" />
    </svg>
  );
}

export function ReaderModeIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M4 5h7v14H4zM13 5h7v14h-7z" />
    </svg>
  );
}

export function Cube3DIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" />
      <path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" />
    </svg>
  );
}

export function UploadIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M12 16V5M7.5 9.5L12 5l4.5 4.5" />
      <path d="M4 17v3h16v-3" />
    </svg>
  );
}

export function SettingsIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M4 7h16M4 17h16" />
      <rect x="8" y="4.5" width="3" height="5" fill="currentColor" stroke="none" />
      <rect x="13" y="14.5" width="3" height="5" fill="currentColor" stroke="none" />
    </svg>
  );
}

export function InboxIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M3 6h18v12H3z" />
      <path d="M3 7l9 6 9-6" />
    </svg>
  );
}

export function MenuIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  );
}

export function TrashIcon({ className = 'h-4 w-4', ...props }: IconProps) {
  return (
    <svg {...baseProps} className={className} {...props}>
      <path d="M4 7h16M9 7V4h6v3M7 7v13h10V7" />
    </svg>
  );
}
