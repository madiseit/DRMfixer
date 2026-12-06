interface LogoProps {
  size?: number;
  className?: string;
}

/** Иконка приложения: синий скруглённый квадрат, белый щит и play (источник: docs/design/icon/app-icon.svg). */
export function Logo({ size = 16, className }: LogoProps) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 1024 1024"
      width={size}
      height={size}
      className={className}
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="drmfixer-logo-bg" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3D97FF" />
          <stop offset="1" stopColor="#0A6CFF" />
        </linearGradient>
      </defs>
      <rect width="1024" height="1024" rx="228" fill="url(#drmfixer-logo-bg)" />
      <path
        d="M512 212 L780 306 V516 C780 684 664 790 512 848 C360 790 244 684 244 516 V306 Z"
        fill="#FFFFFF"
        stroke="#FFFFFF"
        strokeWidth="24"
        strokeLinejoin="round"
      />
      <path
        d="M462 432 L462 628 L622 530 Z"
        fill="#1A7BFF"
        stroke="#1A7BFF"
        strokeWidth="36"
        strokeLinejoin="round"
      />
    </svg>
  );
}
