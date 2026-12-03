import React, { useRef } from 'react';

interface BabaPlayLogoProps {
  variant?: 'light' | 'dark';
  size?: 'sm' | 'md' | 'lg';
  suffix?: string;
  onSecretTrigger?: () => void;
}

export const BabaPlayLogo: React.FC<BabaPlayLogoProps> = ({
  variant = 'light',
  size = 'md',
  suffix,
  onSecretTrigger,
}) => {
  const tapCountRef = useRef(0);
  const lastTapRef = useRef(0);

  const handleTap = () => {
    if (!onSecretTrigger) return;
    const now = Date.now();
    if (now - lastTapRef.current > 2200) {
      tapCountRef.current = 0;
    }
    lastTapRef.current = now;
    tapCountRef.current += 1;
    if (tapCountRef.current >= 5) {
      tapCountRef.current = 0;
      onSecretTrigger();
    }
  };

  const textSize =
    size === 'lg'
      ? 'text-[26px]'
      : size === 'sm'
      ? 'text-[19px]'
      : 'text-[22px]';

  const crownSize =
    size === 'lg'
      ? 'w-4 h-3.5 -top-2.5 right-[-2px]'
      : size === 'sm'
      ? 'w-3 h-2.5 -top-2 right-[-1px]'
      : 'w-3.5 h-3 -top-2 right-[-2px]';

  const mainGrad =
    variant === 'light'
      ? 'bg-gradient-to-b from-[#ff7b39] via-[#ff4b36] to-[#e11d48] bg-clip-text text-transparent drop-shadow-[0_2px_2px_rgba(255,75,54,0.22)]'
      : 'bg-gradient-to-b from-[#ffffff] via-[#fff2e2] to-[#ffd29d] bg-clip-text text-transparent drop-shadow-[0_2px_4px_rgba(0,0,0,0.3)]';

  const crownFill = variant === 'light' ? '#ff4b36' : '#ffd86b';
  const crownHighlight = variant === 'light' ? '#ff8a4c' : '#fff6cc';

  return (
    <div
      onClick={handleTap}
      className="inline-flex items-baseline select-none cursor-pointer pt-1.5"
    >
      <span
        className={`font-logo ${textSize} font-black tracking-[-0.03em] leading-none inline-flex items-baseline`}
      >
        <span className={mainGrad}>BabaPla</span>
        <span className="relative inline-block leading-none">
          {/* Iconic 3-petal spade crown nestled over 'y' */}
          <svg
            viewBox="0 0 28 22"
            className={`absolute ${crownSize} pointer-events-none drop-shadow-xs`}
            aria-hidden="true"
          >
            {/* Left wing petal */}
            <path
              d="M2.5 9.5C1 6.5 3 4 5.8 5.2L11.5 11.5L7.5 14C4.8 13.5 3.2 11.5 2.5 9.5Z"
              fill={crownHighlight}
            />
            {/* Right wing petal */}
            <path
              d="M25.5 9.5C27 6.5 25 4 22.2 5.2L16.5 11.5L20.5 14C23.2 13.5 24.8 11.5 25.5 9.5Z"
              fill={crownHighlight}
            />
            {/* Center spade crown */}
            <path
              d="M14 1.5C11.2 4.8 8.2 7.4 8.2 10.6C8.2 12.8 9.9 14.3 12 14.3C13 14.3 13.6 13.8 14 13.2C14.4 13.8 15 14.3 16 14.3C18.1 14.3 19.8 12.8 19.8 10.6C19.8 7.4 16.8 4.8 14 1.5Z"
              fill={crownFill}
            />
            {/* Spade stem base */}
            <path d="M12.6 14L14 17.5L15.4 14Z" fill={crownFill} />
          </svg>
          <span className={mainGrad}>y</span>
        </span>
      </span>

      {suffix && (
        <span
          className={`ml-1.5 text-sm font-extrabold ${
            variant === 'light' ? 'text-slate-600' : 'text-white/95'
          }`}
        >
          {suffix}
        </span>
      )}
    </div>
  );
};
