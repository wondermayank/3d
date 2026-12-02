import React from 'react';
import type { GrowthStageIndex } from '../types';

interface StageIconProps {
  stage: GrowthStageIndex;
  className?: string;
}

export const StageIcon: React.FC<StageIconProps> = ({ stage, className = 'w-5 h-5' }) => {
  switch (stage) {
    case 0:
      // Dormant Seed SVG
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path
            d="M12 4C8.5 7 7 10.5 7 14a5 5 0 0 0 10 0c0-3.5-1.5-7-5-10Z"
            fill="#93c5fd"
            stroke="#1d4ed8"
            strokeWidth="1.8"
          />
          <path d="M12 7v10" stroke="#1e40af" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 1:
      // First Sprout SVG
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 20V10" stroke="#1d4ed8" strokeWidth="2" strokeLinecap="round" />
          <path
            d="M12 12C12 8.5 15.5 6 19 6.5C18.5 10 15.5 12.5 12 12Z"
            fill="#60a5fa"
            stroke="#1d4ed8"
            strokeWidth="1.6"
          />
          <path
            d="M12 14C12 11 9 8.5 5 9C5.5 12 8.5 14.5 12 14Z"
            fill="#bfdbfe"
            stroke="#1d4ed8"
            strokeWidth="1.6"
          />
        </svg>
      );
    case 2:
      // Young Sapling SVG
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 21V9" stroke="#1e40af" strokeWidth="2" strokeLinecap="round" />
          <path d="M12 14l4-3" stroke="#1e40af" strokeWidth="1.6" strokeLinecap="round" />
          <circle cx="12" cy="8" r="3.5" fill="#60a5fa" stroke="#1d4ed8" strokeWidth="1.6" />
          <circle cx="16.5" cy="10.5" r="2.2" fill="#93c5fd" stroke="#1d4ed8" strokeWidth="1.5" />
          <circle cx="8" cy="11.5" r="2" fill="#bfdbfe" stroke="#1d4ed8" strokeWidth="1.5" />
        </svg>
      );
    case 3:
      // Growing Tree SVG
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 21v-7" stroke="#1e3a8a" strokeWidth="2.4" strokeLinecap="round" />
          <path
            d="M12 3a6 6 0 0 0-5.2 9A4.5 4.5 0 0 0 9 16h6a4.5 4.5 0 0 0 2.2-4A6 6 0 0 0 12 3Z"
            fill="#60a5fa"
            stroke="#1d4ed8"
            strokeWidth="1.7"
          />
        </svg>
      );
    case 4:
      // Mature Canopy SVG
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 22v-6" stroke="#1e3a8a" strokeWidth="2.6" strokeLinecap="round" />
          <path
            d="M12 2.5L5.5 11h3.2L4.5 16.5h15L15.3 11h3.2L12 2.5Z"
            fill="#3b82f6"
            stroke="#1e40af"
            strokeWidth="1.7"
            strokeLinejoin="round"
          />
        </svg>
      );
    case 5:
    default:
      // Ancient Guardian SVG
      return (
        <svg viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 22v-6.5M9.5 22l2.5-3 2.5 3" stroke="#1e3a8a" strokeWidth="2" strokeLinecap="round" />
          <circle cx="12" cy="9.5" r="6.5" fill="#2563eb" stroke="#1e40af" strokeWidth="1.7" />
          <path
            d="M12 5l1.1 2.4 2.6.4-1.9 1.8.5 2.6L12 11l-2.3 1.2.5-2.6-1.9-1.8 2.6-.4L12 5Z"
            fill="#ffffff"
          />
        </svg>
      );
  }
};
