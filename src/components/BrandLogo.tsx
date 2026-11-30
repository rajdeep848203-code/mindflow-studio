import React from 'react';

interface BrandLogoProps {
  size?: number;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({ size = 32, className = '' }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="36" height="36" rx="10" fill="#191B24" stroke="#2D3244" strokeWidth="1.2" />
      <path
        d="M11.5 18H16.5M19.5 16L24.5 11.5M19.5 20L24.5 24.5"
        stroke="url(#mindflow-line)"
        strokeWidth="2"
        strokeLinecap="round"
      />
      <circle cx="9.5" cy="18" r="2.75" fill="#2196F3" />
      <circle cx="18" cy="18" r="3.25" fill="#FFFFFF" stroke="#2196F3" strokeWidth="1.75" />
      <circle cx="26" cy="10.5" r="2.5" fill="#8B5CF6" />
      <circle cx="26" cy="25.5" r="2.5" fill="#2196F3" />
      <defs>
        <linearGradient id="mindflow-line" x1="11.5" y1="18" x2="24.5" y2="18" gradientUnits="userSpaceOnUse">
          <stop stopColor="#2196F3" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
      </defs>
    </svg>
  );
};
