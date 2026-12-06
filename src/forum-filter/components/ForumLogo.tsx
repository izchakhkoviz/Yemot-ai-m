import React from 'react';

interface ForumLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  subtitle?: string;
}

export const ForumLogo: React.FC<ForumLogoProps> = ({
  size = 'md',
  showText = true,
  subtitle = 'בימות המשיח'
}) => {
  const iconSizes = {
    sm: 'w-8 h-8',
    md: 'w-10 h-10',
    lg: 'w-14 h-14',
    xl: 'w-20 h-20',
  };

  const titleSizes = {
    sm: 'text-sm',
    md: 'text-base',
    lg: 'text-xl',
    xl: 'text-2xl',
  };

  return (
    <div className="flex items-center gap-3">
      {/* SVG Icon Emblem */}
      <div className={`${iconSizes[size]} relative shrink-0 rounded-2xl bg-gradient-to-tr from-amber-600 via-amber-400 to-amber-200 p-[1.5px] shadow-lg shadow-amber-500/20`}>
        <div className="w-full h-full bg-[#07090f] rounded-[14px] flex items-center justify-center overflow-hidden relative">
          
          {/* Subtle internal gold glow */}
          <div className="absolute inset-0 bg-gradient-to-br from-amber-500/12 to-transparent pointer-events-none" />

          <svg
            viewBox="0 0 48 48"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            className="w-4/5 h-4/5 drop-shadow-md"
          >
            {/* Forum discussion bubble (back) */}
            <path
              d="M10 12C10 8.68629 12.6863 6 16 6H32C35.3137 6 38 8.68629 38 12V22C38 25.3137 35.3137 28 32 28H24L17 34V28H16C12.6863 28 10 25.3137 10 22V12Z"
              fill="url(#bubbleGrad)"
              fillOpacity="0.9"
            />

            {/* Smart audio soundwaves inside bubble representing voice messages */}
            <rect x="17" y="14" width="2.5" height="6" rx="1.25" fill="#fde68a" />
            <rect x="22.5" y="11" width="2.5" height="12" rx="1.25" fill="#ffffff" />
            <rect x="28" y="13" width="2.5" height="8" rx="1.25" fill="#34d399" />

            {/* Phone handset emblem overlapping at bottom-right */}
            <g transform="translate(20, 18)">
              <circle cx="14" cy="14" r="11" fill="#07090f" stroke="url(#phoneRing)" strokeWidth="2" />
              <path
                d="M10 9.5C9.5 9.5 9 10 9 10.5C9 14.5 12 17.5 16 17.5C16.5 17.5 17 17 17 16.5V15C17 14.5 16.5 14 16 14L14.5 13.5C14 13.3 13.5 13.5 13.2 13.8L12.5 14.5C11.5 13.8 10.7 13 10 12L10.7 11.3C11 11 11.2 10.5 11 10L10.5 8.5C10.3 8 9.8 7.5 9.3 7.5H8C7.5 7.5 7 8 7 8.5"
                transform="translate(1, 2) scale(0.9)"
                stroke="#f3d285"
                strokeWidth="1.75"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
              />
            </g>

            {/* Gradients */}
            <defs>
              <linearGradient id="bubbleGrad" x1="10" y1="6" x2="38" y2="34" gradientUnits="userSpaceOnUse">
                <stop stopColor="#d4a853" />
                <stop offset="0.6" stopColor="#b8862d" />
                <stop offset="1" stopColor="#8f6319" />
              </linearGradient>
              <linearGradient id="phoneRing" x1="3" y1="3" x2="25" y2="25" gradientUnits="userSpaceOnUse">
                <stop stopColor="#f3d285" />
                <stop offset="1" stopColor="#34d399" />
              </linearGradient>
            </defs>
          </svg>
        </div>
      </div>

      {/* Brand Text */}
      {showText && (
        <div className="text-right">
          <div className="flex items-center gap-2">
            <h1 className={`${titleSizes[size]} font-black text-gold-gradient tracking-wide`}>
              מודל סינון וניהול פורומים
            </h1>
            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 border border-amber-500/30">
              ימות AI
            </span>
          </div>
          {subtitle && (
            <p className="text-[11px] text-slate-400 font-medium leading-tight mt-0.5">
              {subtitle}
            </p>
          )}
        </div>
      )}
    </div>
  );
};


