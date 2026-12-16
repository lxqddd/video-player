import type { ReactNode, SVGProps } from 'react'

export type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Stroke({ size = 18, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

function Solid({ size = 18, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="currentColor"
      stroke="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      {children}
    </svg>
  )
}

export function BrandMark({ size = 24, ...props }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="11 10 42 42"
      fill="none"
      aria-hidden="true"
      focusable="false"
      {...props}
    >
      <defs>
        <mask id="brand-mark-bite">
          <rect width="64" height="64" fill="#fff" />
          <circle cx="37.4" cy="29.4" r="14" fill="#000" />
        </mask>
        <linearGradient id="brand-mark-moon" x1="6" y1="8" x2="48" y2="56" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor="#ffd896" />
          <stop offset="0.5" stopColor="#efa842" />
          <stop offset="1" stopColor="#bd7420" />
        </linearGradient>
      </defs>
      <circle cx="32" cy="31.1" r="17.9" fill="url(#brand-mark-moon)" mask="url(#brand-mark-bite)" />
      <path
        d="M34.4 25.9 42.3 30l-7.9 4.1Z"
        fill="var(--paper-strong)"
        stroke="var(--paper-strong)"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M47.5 16.9c.25 1.5.8 2.05 2.3 2.3-1.5.25-2.05.8-2.3 2.3-.25-1.5-.8-2.05-2.3-2.3 1.5-.25 2.05-.8 2.3-2.3Z"
        fill="#f6efe2"
      />
    </svg>
  )
}

export function PlayIcon({ size = 18, ...props }: IconProps) {
  return (
    <Solid size={size} {...props}>
      <path d="M8.6 5.9 18.8 12 8.6 18.1Z" />
    </Solid>
  )
}

export function PauseIcon({ size = 18, ...props }: IconProps) {
  return (
    <Solid size={size} {...props}>
      <rect x="6.6" y="5.5" width="3.6" height="13" rx="0.8" />
      <rect x="13.8" y="5.5" width="3.6" height="13" rx="0.8" />
    </Solid>
  )
}

export function RewindIcon({ size = 18, ...props }: IconProps) {
  return (
    <Solid size={size} {...props}>
      <path d="M11.4 7 5.6 12l5.8 5V7Z" />
      <path d="M19 7l-5.8 5 5.8 5V7Z" />
    </Solid>
  )
}

export function ForwardIcon({ size = 18, ...props }: IconProps) {
  return (
    <Solid size={size} {...props}>
      <path d="M12.6 7 18.4 12l-5.8 5V7Z" />
      <path d="M5 7l5.8 5L5 17V7Z" />
    </Solid>
  )
}

export function SkipBackIcon({ size = 18, ...props }: IconProps) {
  return (
    <Solid size={size} {...props}>
      <rect x="5" y="6" width="1.8" height="12" rx="0.9" />
      <path d="M18.5 6.8 9.4 12l9.1 5.2V6.8Z" />
    </Solid>
  )
}

export function SkipForwardIcon({ size = 18, ...props }: IconProps) {
  return (
    <Solid size={size} {...props}>
      <rect x="17.2" y="6" width="1.8" height="12" rx="0.9" />
      <path d="M5.5 6.8 14.6 12l-9.1 5.2V6.8Z" />
    </Solid>
  )
}

export function VolumeIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4Z" />
      <path d="M14.8 8.6a5 5 0 0 1 0 6.8" />
      <path d="M17.4 6a8.6 8.6 0 0 1 0 12" />
    </Stroke>
  )
}

export function VolumeMuteIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M4 9.5h3l4-3.5v12l-4-3.5H4Z" />
      <path d="m15 9.5 5 5" />
      <path d="m20 9.5-5 5" />
    </Stroke>
  )
}

export function PipIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <rect x="3" y="5" width="18" height="14" rx="1.6" />
      <rect x="12" y="11.5" width="6.5" height="4.8" rx="0.6" fill="currentColor" stroke="none" />
    </Stroke>
  )
}

export function FullscreenIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M4 9V4h5" />
      <path d="M20 9V4h-5" />
      <path d="M4 15v5h5" />
      <path d="M20 15v5h-5" />
    </Stroke>
  )
}

export function ExitFullscreenIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M9 4v5H4" />
      <path d="M15 4v5h5" />
      <path d="M9 20v-5H4" />
      <path d="M15 20v-5h5" />
    </Stroke>
  )
}

export function PanelLeftIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="1.4" />
      <path d="M9.5 4.5v15" />
    </Stroke>
  )
}

export function PlusIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M12 5v14" />
      <path d="M5 12h14" />
    </Stroke>
  )
}

export function CloseIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="m6 6 12 12" />
      <path d="M18 6 6 18" />
    </Stroke>
  )
}

export function SearchIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <circle cx="11" cy="11" r="6.2" />
      <path d="m15.6 15.6 4.4 4.4" />
    </Stroke>
  )
}

export function ChevronIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="m9.5 6 6 6-6 6" />
    </Stroke>
  )
}

export function LoopIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M17 3.5 19.5 6 17 8.5" />
      <path d="M4.5 11V9.5A3.5 3.5 0 0 1 8 6h11.5" />
      <path d="M7 20.5 4.5 18 7 15.5" />
      <path d="M19.5 13v1.5A3.5 3.5 0 0 1 16 18H4.5" />
    </Stroke>
  )
}

export function HelpIcon({ size = 18, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <circle cx="12" cy="12" r="8.6" />
      <path d="M9.7 9.3a2.4 2.4 0 1 1 3 3c-.6.3-.7.8-.7 1.5" />
      <path d="M12 16.8v.2" />
    </Stroke>
  )
}

export function UpdateIcon({ size = 16, ...props }: IconProps) {
  return (
    <Stroke size={size} {...props}>
      <path d="M12 4v10" />
      <path d="m8 10.5 4 4 4-4" />
      <path d="M5 18h14" />
    </Stroke>
  )
}

export function ReelGraphic({ className }: { className?: string }) {
  const holes = Array.from({ length: 6 }, (_, index) => {
    const angle = ((index * 60 - 90) * Math.PI) / 180
    return {
      cx: 120 + 54 * Math.cos(angle),
      cy: 120 + 54 * Math.sin(angle)
    }
  })

  const spokes = Array.from({ length: 3 }, (_, index) => {
    const angle = ((index * 60 - 60) * Math.PI) / 180
    return {
      x1: 120 + 28 * Math.cos(angle),
      y1: 120 + 28 * Math.sin(angle),
      x2: 120 + 70 * Math.cos(angle),
      y2: 120 + 70 * Math.sin(angle)
    }
  })

  return (
    <svg
      className={className}
      viewBox="0 0 240 240"
      fill="none"
      stroke="currentColor"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="120" cy="120" r="94" strokeWidth="1" />
      <circle cx="120" cy="120" r="86" strokeWidth="0.6" strokeDasharray="1 8" />
      <circle cx="120" cy="120" r="26" strokeWidth="1" />
      <circle cx="120" cy="120" r="9" strokeWidth="0.8" />
      {holes.map((hole, index) => (
        <circle key={index} cx={hole.cx} cy={hole.cy} r="15.5" strokeWidth="0.8" />
      ))}
      {spokes.map((spoke, index) => (
        <path
          key={index}
          d={`M${spoke.x1} ${spoke.y1} L${spoke.x2} ${spoke.y2}`}
          strokeWidth="0.6"
        />
      ))}
      <path d="M120 26v8M120 206v8M26 120h8M206 120h8" strokeWidth="0.7" />
    </svg>
  )
}
