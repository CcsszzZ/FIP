import React from 'react';

interface UserAvatarProps {
  name: string;
  size?: 'sm' | 'md' | 'lg';
}

export const UserAvatar: React.FC<UserAvatarProps> = ({ name, size = 'sm' }) => {
  const dimensions =
    size === 'lg' ? 'w-14 h-14' : size === 'md' ? 'w-9 h-9' : 'w-7 h-7';

  if (name === 'Catherine Chen') {
    return (
      <div
        className={`${dimensions} rounded-full overflow-hidden bg-[#D9E2EC] border border-slate-200 shrink-0 flex items-center justify-center`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <rect width="64" height="64" fill="#D5DEE8" />
          <path
            d="M18 32c0-10 6-18 14-18s14 8 14 18v12H18V32z"
            fill="#1D2B3A"
          />
          <path
            d="M10 64c2-11 10-16 22-16s20 5 22 16H10z"
            fill="#2B3E52"
          />
          <path d="M26 48l6 12 6-12H26z" fill="#F8FAFC" />
          <rect x="28" y="40" width="8" height="10" rx="3" fill="#F3D2C1" />
          <ellipse cx="32" cy="30" rx="10" ry="12" fill="#F7D9C8" />
          <path
            d="M21 26c1-8 6-12 11-12 6 0 11 4 11 12-3-4-7-5-11-5-4 0-8 2-11 5z"
            fill="#1D2B3A"
          />
          <circle cx="28.5" cy="30" r="1.1" fill="#243447" />
          <circle cx="35.5" cy="30" r="1.1" fill="#243447" />
          <path
            d="M29.5 35.5c1.5 1.2 3.5 1.2 5 0"
            stroke="#C97A73"
            strokeWidth="1.3"
            strokeLinecap="round"
            fill="none"
          />
        </svg>
      </div>
    );
  }

  const parts = name.trim().split(/\s+/);
  const initials =
    parts.length >= 2
      ? `${parts[0][0]}${parts[1][0]}`.toUpperCase()
      : name.slice(0, 2).toUpperCase();

  const paletteMap: Record<string, string> = {
    AD: 'bg-[#0369A1] text-white',
    LL: 'bg-[#0F766E] text-white',
    SW: 'bg-[#1D4ED8] text-white',
    ET: 'bg-[#334155] text-white',
    KY: 'bg-[#0E7490] text-white',
  };
  const colorClass = paletteMap[initials] ?? 'bg-[#24415A] text-white';

  return (
    <div
      className={`${dimensions} rounded-full ${colorClass} shrink-0 flex items-center justify-center font-semibold text-[11px] border border-white/20`}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
};
