interface BrandLogoProps {
  /** 'compact' fits cleanly in the top navigation bar; 'hero' is larger for the sign-in/onboarding screen */
  variant?: 'compact' | 'hero';
}

export function BrandLogo({ variant = 'compact' }: BrandLogoProps) {
  const isHero = variant === 'hero';

  return (
    <div className={`inline-flex items-center ${isHero ? 'gap-4' : 'gap-2 sm:gap-3'} min-w-0 text-left`}>
      {/* Crisp custom inline SVG shield + document + checkmark emblem */}
      <svg
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className={isHero ? 'h-12 w-12 shrink-0' : 'h-8 w-8 sm:h-9 sm:w-9 shrink-0'}
      >
        <path
          d="M20 2.5L35 8.2V19.6C35 28.5 28.6 34.7 20 37.5C11.4 34.7 5 28.5 5 19.6V8.2L20 2.5Z"
          fill="#0F4C5C"
        />
        <path
          d="M20 4.5L33 9.4V19.6C33 27.3 27.4 32.8 20 35.3C12.6 32.8 7 27.3 7 19.6V9.4L20 4.5Z"
          stroke="#D6EAED"
          strokeWidth="1.2"
          strokeOpacity="0.45"
        />
        <rect
          x="12.5"
          y="10.5"
          width="15"
          height="18"
          rx="2"
          fill="#FFFFFF"
          fillOpacity="0.96"
        />
        <path
          d="M15.5 14.75H24.5"
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M15.5 18.25H21.5"
          stroke="#94A3B8"
          strokeWidth="1.5"
          strokeLinecap="round"
        />
        <path
          d="M15.5 23.2L18.4 26L24.8 19.8"
          stroke="#0F4C5C"
          strokeWidth="2.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>

      <div className="flex flex-col min-w-0 leading-none">
        <span
          className={`font-bold tracking-tight text-slate-950 whitespace-nowrap ${
            isHero ? 'text-2xl sm:text-3xl' : 'text-sm sm:text-xl'
          }`}
        >
          F.U.B.A.R
        </span>
        <span
          className={`mt-1 font-medium tracking-[0.015em] text-slate-600 ${
            isHero
              ? 'text-xs sm:text-sm leading-snug'
              : 'hidden sm:block text-[11px] leading-tight whitespace-nowrap'
          }`}
        >
          Formatted Uniquely to Beat Automated Recruiters
        </span>
      </div>
    </div>
  );
}
