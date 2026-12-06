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
        aria-label="ComptaFlow AI Logo"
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
        <path
          d="M12 10.5C12 9.67157 12.6716 9 13.5 9H22.5L28 14.5V29.5C28 30.3284 27.3284 31 26.5 31H13.5C12.6716 31 12 30.3284 12 29.5V10.5Z"
          stroke="#FFFFFF"
          strokeWidth="1.8"
          strokeLinejoin="round"
        />
        <path
          d="M22 9V15H28"
          stroke="#3B82F6"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M16 20H24M16 24.5H20.5"
          stroke="#93C5FD"
          strokeWidth="1.8"
          strokeLinecap="round"
        />
        <circle cx="24" cy="24.5" r="2.3" fill="#7C3AED" stroke="#FFFFFF" strokeWidth="1.2" />
      </svg>
      {!collapsed && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-semibold tracking-tight ${textSize} ${light ? 'text-white' : 'text-[#0F172A]'
              }`}
          >
            ComptaFlow{' '}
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
