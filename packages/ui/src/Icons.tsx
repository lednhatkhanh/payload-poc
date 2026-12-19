import type React from 'react';
import { cn } from './cn.ts';

export type IconTone =
  | 'current'
  | 'brand'
  | 'brand-light'
  | 'muted'
  | 'subtle'
  | 'warning'
  | 'danger'
  | 'success'
  | 'arrow-hover';

export type IconProps = {
  className?: string;
  tone?: IconTone;
};

const TONE_CLASSES: Record<IconTone, string> = {
  current: '',
  brand: 'text-brand',
  'brand-light': 'text-brand-tint-border',
  muted: 'text-ink-muted',
  subtle: 'text-ink-subtle',
  warning: 'text-warning',
  danger: 'text-danger',
  success: 'text-success',
  'arrow-hover':
    'text-ink-subtle transition-transform group-hover:translate-x-0.5 group-hover:text-brand',
};

function SvgIcon({
  children,
  className,
  tone = 'current',
}: {
  children: React.ReactNode;
  className?: string;
  tone?: IconTone;
}): React.JSX.Element {
  return (
    <svg
      aria-hidden="true"
      className={cn('h-4 w-4 shrink-0', TONE_CLASSES[tone], className)}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={1.75}
      viewBox="0 0 24 24"
    >
      {children}
    </svg>
  );
}

export function IconShip({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M2 21c.6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1 .6.5 1.2 1 2.5 1 2.5 0 2.5-2 5-2 1.3 0 1.9.5 2.5 1" />
      <path d="M19.38 20A11.6 11.6 0 0 0 21 14l-9-4-9 4c0 2.9.94 5.34 2.81 7.76" />
      <path d="M19 13V7a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v6" />
      <path d="M12 10v4" />
      <path d="M12 2v3" />
    </SvgIcon>
  );
}

export function IconGlobe({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20" />
      <path d="M2 12h20" />
    </SvgIcon>
  );
}

export function IconCompass({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <circle cx="12" cy="12" r="10" />
      <polygon points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76" />
    </SvgIcon>
  );
}

export function IconCalendar({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M8 2v4" />
      <path d="M16 2v4" />
      <rect height="18" rx="2" width="18" x="3" y="4" />
      <path d="M3 10h18" />
    </SvgIcon>
  );
}

export function IconClock({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <circle cx="12" cy="12" r="10" />
      <polyline points="12 6 12 12 16 14" />
    </SvgIcon>
  );
}

export function IconMapPin({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0" />
      <circle cx="12" cy="10" r="3" />
    </SvgIcon>
  );
}

export function IconPhone({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z" />
    </SvgIcon>
  );
}

export function IconMail({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <rect height="16" rx="2" width="20" x="2" y="4" />
      <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
    </SvgIcon>
  );
}

export function IconArrowRight({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M5 12h14" />
      <path d="m12 5 7 7-7 7" />
    </SvgIcon>
  );
}

export function IconArrowLeft({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="m12 19-7-7 7-7" />
      <path d="M19 12H5" />
    </SvgIcon>
  );
}

export function IconSearch({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <circle cx="11" cy="11" r="8" />
      <path d="m21 21-4.3-4.3" />
    </SvgIcon>
  );
}

export function IconAlertTriangle({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3" />
      <path d="M12 9v4" />
      <path d="M12 17h.01" />
    </SvgIcon>
  );
}

export function IconInfo({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4" />
      <path d="M12 8h.01" />
    </SvgIcon>
  );
}

export function IconShield({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  );
}

export function IconNewspaper({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
      <path d="M18 14h-8" />
      <path d="M15 18h-5" />
      <path d="M10 6h8v4h-8V6Z" />
    </SvgIcon>
  );
}

export function IconBuilding({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <rect height="20" rx="2" ry="2" width="16" x="4" y="2" />
      <path d="M9 22v-4h6v4" />
      <path d="M8 6h.01" />
      <path d="M16 6h.01" />
      <path d="M12 6h.01" />
      <path d="M12 10h.01" />
      <path d="M12 14h.01" />
      <path d="M16 10h.01" />
      <path d="M16 14h.01" />
      <path d="M8 10h.01" />
      <path d="M8 14h.01" />
    </SvgIcon>
  );
}

export function IconContainer({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M22 7.7c0-.6-.4-1.2-.8-1.5l-6.3-3.9a1.72 1.72 0 0 0-1.7 0l-10.3 6c-.5.2-.9.8-.9 1.4v6.6c0 .5.4 1.2.8 1.5l6.3 3.9a1.72 1.72 0 0 0 1.7 0l10.3-6c.5-.3.9-1 .9-1.5Z" />
      <path d="M10 21.9V14L2.1 9.1" />
      <path d="m10 14 11.9-6.9" />
      <path d="M14 19.8v-8.1" />
      <path d="M18 17.5V9.4" />
    </SvgIcon>
  );
}

export function IconChevronDown({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="m6 9 6 6 6-6" />
    </SvgIcon>
  );
}

export function IconFileText({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" />
      <path d="M14 2v4a2 2 0 0 0 2 2h4" />
      <path d="M10 9H8" />
      <path d="M16 13H8" />
      <path d="M16 17H8" />
    </SvgIcon>
  );
}

export function IconReceipt({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
      <path d="M16 8h-6a2 2 0 1 0 0 4h4a2 2 0 1 1 0 4H8" />
      <path d="M12 17.5v-11" />
    </SvgIcon>
  );
}

export function IconCheckCircle({ className, tone }: IconProps): React.JSX.Element {
  return (
    <SvgIcon className={className} tone={tone}>
      <circle cx="12" cy="12" r="10" />
      <path d="m9 12 2 2 4-4" />
    </SvgIcon>
  );
}
