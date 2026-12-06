import React from 'react';

interface BrandLogoProps {
  collapsed?: boolean;
  light?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  collapsed = false,
  light = false,
  size = 'md',
}) => {
  const iconSize = size === 'lg' ? 'h-10 w-10' : size === 'sm' ? 'h-7 w-7' : 'h-8 w-8';
  const textSize = size === 'lg' ? 'text-xl' : size === 'sm' ? 'text-sm' : 'text-[15px]';

  return (
    <div className="flex items-center gap-2.5 select-none">
      <svg
        viewBox="0 0 40 40"
        fill="none"
        className={`${iconSize} shrink-0`}
        role="img" aria-label="MIZAN AI"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={light ? '#FFFFFF' : '#172554'}
          fillOpacity={light ? 0.14 : 1}
        />
        {light && (
          <rect
            x="0.75"
            y="0.75"
            width="38.5"
            height="38.5"
            rx="9.25"
            stroke="#FFFFFF"
            strokeOpacity="0.25"
            strokeWidth="1.5"
          />
        )}
        <path d="M20 12.5V28.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M14.5 29H25.5" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M9 14.5H31" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" />
        <path d="M10.5 14.5L7.2 22M10.5 14.5L13.8 22M29.5 14.5L26.2 22M29.5 14.5L32.8 22" stroke="#93C5FD" strokeWidth="1.3" strokeLinecap="round" />
        <path d="M6.3 22H14.7C14.2 24.6 12.5 26 10.5 26C8.5 26 6.8 24.6 6.3 22Z" fill="#FFFFFF" />
        <path d="M25.3 22H33.7C33.2 24.6 31.5 26 29.5 26C27.5 26 25.8 24.6 25.3 22Z" fill="#FFFFFF" />
        <circle cx="20" cy="11.5" r="2.6" fill="#3B82F6" stroke="#FFFFFF" strokeWidth="1.2" />
      </svg>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-semibold tracking-tight ${textSize} ${light ? 'text-white' : 'text-[#0F172A]'
              }`}
          >
            MIZAN{' '}
            <span className={light ? 'text-[#93C5FD]' : 'text-[#3B82F6]'}>AI</span>
          </span>
          {size === 'lg' && (
            <span
              className={`text-[11px] font-medium ${light ? 'text-slate-300' : 'text-[#64748B]'
                }`}
            >
              Smart Accounting. Clear Decisions.
            </span>
          )}
        </div>
      )}
    </div>
  );
};
