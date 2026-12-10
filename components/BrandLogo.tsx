import React from 'react';

interface BrandLogoProps {
  compact?: boolean;
  showSubtitle?: boolean;
  size?: 'sm' | 'md' | 'lg';
}

export function BrandLogo({
  compact = false,
  showSubtitle = false,
  size = 'md',
}: BrandLogoProps) {
  const tileSize = size === 'lg' ? 44 : size === 'sm' ? 30 : 36;
  const textClass =
    size === 'lg'
      ? 'text-lg font-bold'
      : size === 'sm'
        ? 'text-sm font-bold'
        : 'text-sm font-bold';

  return (
    <div className="inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0">
      <svg
        width={tileSize}
        height={tileSize}
        viewBox="0 0 44 44"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect x="2" y="2" width="40" height="40" rx="12" fill="#4F46E5" />
        <path
          d="M12.5 14.5C12.5 11.7386 14.7386 9.5 17.5 9.5C19.9853 9.5 22 11.5147 22 14V22H16.5C14.2909 22 12.5 20.2091 12.5 18V14.5Z"
          fill="#FFFFFF"
          fillOpacity="0.95"
        />
        <path
          d="M31.5 14.5C31.5 11.7386 29.2614 9.5 26.5 9.5C24.0147 9.5 22 11.5147 22 14V22H27.5C29.7091 22 31.5 20.2091 31.5 18V14.5Z"
          fill="#99F6E4"
        />
        <path
          d="M14.5 28.5C14.5 24.9101 17.4101 22 21 22H22V29.5C22 31.9853 19.9853 34 17.5 34C15.8431 34 14.5 32.6569 14.5 31V28.5Z"
          fill="#CCFBF1"
        />
        <path
          d="M29.5 28.5C29.5 24.9101 26.5899 22 23 22H22V29.5C22 31.9853 24.0147 34 26.5 34C28.1569 34 29.5 32.6569 29.5 31V28.5Z"
          fill="#FFFFFF"
          fillOpacity="0.92"
        />
        <rect x="20.2" y="15.5" width="3.6" height="13" rx="1.8" fill="#0F766E" />
        <rect x="15.5" y="20.2" width="13" height="3.6" rx="1.8" fill="#0F766E" />
      </svg>
      {!compact && (
        <div className="flex flex-col leading-tight">
          <span className={`${textClass} text-slate-900 tracking-normal`}>
            درمانگاه شبانه‌روزی پاستور
          </span>
          {showSubtitle && (
            <span className="text-[11px] text-slate-500 font-normal">
              سامانه پذیرش و مدیریت کلینیک
            </span>
          )}
        </div>
      )}
    </div>
  );
}
