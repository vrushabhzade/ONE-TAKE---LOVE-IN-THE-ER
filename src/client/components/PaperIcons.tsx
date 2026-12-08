type IconProps = {
  readonly className?: string;
};

export function HeroCutout({ className = 'w-7 h-7' }: IconProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`paper-cutout ${className}`}
      aria-hidden="true"
    >
      {/* Cream paper cutout backing */}
      <circle
        cx="18"
        cy="18"
        r="16"
        fill="#FFFBF4"
        stroke="#0F766E"
        strokeWidth="2.5"
      />
      {/* Scrubs shoulders */}
      <path
        d="M9 30c0-5 4-8 9-8s9 3 9 8"
        fill="#0F766E"
        stroke="#1C1917"
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Head */}
      <circle
        cx="18"
        cy="13.5"
        r="5.5"
        fill="#FDBA74"
        stroke="#1C1917"
        strokeWidth="1.5"
      />
      {/* Hair / cap */}
      <path
        d="M12.5 12.5c0-3.3 2.5-5.5 5.5-5.5s5.5 2.2 5.5 5.5c-1.8-1-3.5-1.3-5.5-1.3s-3.7.3-5.5 1.3z"
        fill="#1C1917"
      />
      {/* Tiny teal cross badge */}
      <path
        d="M18 24.5v4M16 26.5h4"
        stroke="#FAF2E4"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function SweetheartCutout({ className = 'w-7 h-7' }: IconProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`paper-cutout ${className}`}
      aria-hidden="true"
    >
      {/* Distinct heart-topped badge silhouette */}
      <path
        d="M18 33C9 27.5 3.5 21 3.5 13.5 3.5 8.8 7 5.5 11.4 5.5c2.7 0 5.1 1.4 6.6 3.5 1.5-2.1 3.9-3.5 6.6-3.5 4.4 0 7.9 3.3 7.9 8C32.5 21 27 27.5 18 33z"
        fill="#FFFBF4"
        stroke="#BE123C"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M18 29.2C11.2 24.8 7 19.8 7 13.8c0-3 2.1-5 4.9-5 2.1 0 4.1 1.2 6.1 3.7 2-2.5 4-3.7 6.1-3.7 2.8 0 4.9 2 4.9 5 0 6-4.2 11-11 15.4z"
        fill="#BE123C"
      />
      {/* Sparkle highlight */}
      <circle cx="12.5" cy="13" r="1.7" fill="#FFE4E6" />
    </svg>
  );
}

export function MedicineCutout({
  className = 'w-6 h-6',
  collected = false,
}: IconProps & { readonly collected?: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={`paper-cutout ${className} ${collected ? 'opacity-35' : ''}`}
      aria-hidden="true"
    >
      {/* Octagonal med-kit paper backing */}
      <rect
        x="4"
        y="6"
        width="24"
        height="21"
        rx="4"
        fill="#FFFBF4"
        stroke="#B45309"
        strokeWidth="2.2"
      />
      {/* Handle */}
      <path
        d="M12 6V4.5c0-.8.7-1.5 1.5-1.5h5c.8 0 1.5.7 1.5 1.5V6"
        fill="none"
        stroke="#1C1917"
        strokeWidth="2"
      />
      {/* Medical Cross */}
      <path
        d="M16 10.5v12M10 16.5h12"
        stroke="#D97706"
        strokeWidth="4.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function BedCutout({ className = 'w-7 h-7' }: IconProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`paper-cutout ${className}`}
      aria-hidden="true"
    >
      {/* Rolling gurney card */}
      <rect
        x="3"
        y="8"
        width="30"
        height="17"
        rx="4"
        fill="#334155"
        stroke="#FAF2E4"
        strokeWidth="2"
      />
      {/* Red hazard/ER stripe */}
      <rect x="5" y="20" width="26" height="3" rx="1.5" fill="#EF4444" />
      {/* Pillow */}
      <rect
        x="6.5"
        y="10.5"
        width="8"
        height="7"
        rx="2"
        fill="#FAF2E4"
        stroke="#1E293B"
        strokeWidth="1.2"
      />
      {/* Blanket fold */}
      <rect x="16" y="10.5" width="13.5" height="7" rx="2" fill="#94A3B8" />
      {/* Wheels */}
      <circle cx="9.5" cy="29" r="3" fill="#1C1917" stroke="#FAF2E4" strokeWidth="1.4" />
      <circle cx="26.5" cy="29" r="3" fill="#1C1917" stroke="#FAF2E4" strokeWidth="1.4" />
    </svg>
  );
}

export function CameraCutout({ className = 'w-7 h-7' }: IconProps) {
  return (
    <svg
      viewBox="0 0 36 36"
      className={`paper-cutout ${className}`}
      aria-hidden="true"
    >
      {/* Twin film reels */}
      <circle
        cx="12"
        cy="10"
        r="5.2"
        fill="#1C1917"
        stroke="#F59E0B"
        strokeWidth="2"
      />
      <circle
        cx="22"
        cy="10"
        r="5.2"
        fill="#1C1917"
        stroke="#F59E0B"
        strokeWidth="2"
      />
      <circle cx="12" cy="10" r="1.6" fill="#FAF2E4" />
      <circle cx="22" cy="10" r="1.6" fill="#FAF2E4" />
      {/* Camera body */}
      <rect
        x="5"
        y="15"
        width="20"
        height="14"
        rx="3"
        fill="#F59E0B"
        stroke="#1C1917"
        strokeWidth="2"
      />
      {/* Lens cone */}
      <path
        d="M25 18l7-3v14l-7-3z"
        fill="#1C1917"
        stroke="#FAF2E4"
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      {/* Center lens dot */}
      <circle cx="13" cy="22" r="3" fill="#FFFBF4" stroke="#1C1917" strokeWidth="1.4" />
    </svg>
  );
}

export function StarSticker({
  filled,
  className = 'w-8 h-8',
}: IconProps & { readonly filled: boolean }) {
  return (
    <svg
      viewBox="0 0 32 32"
      className={`${className} ${filled ? 'paper-cutout' : ''}`}
      aria-hidden="true"
    >
      <path
        d="M16 3l3.9 7.9 8.7 1.3-6.3 6.1 1.5 8.7L16 22.8 8.2 27l1.5-8.7-6.3-6.1 8.7-1.3z"
        fill={filled ? '#F59E0B' : 'transparent'}
        stroke={filled ? '#FFFBF4' : '#78695E'}
        strokeWidth="2.2"
        strokeDasharray={filled ? undefined : '3 2.5'}
        strokeLinejoin="round"
      />
    </svg>
  );
}
