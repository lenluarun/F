// src/assets/icons/icons.tsx
import React from "react";

export const BrandPrismIcon: React.FC<{ className?: string }> = ({
  className = "w-5 h-5",
}) => (
  <svg viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M3 16.5L8.5 7L13 14.5L17.5 8.5L21 16.5"
      stroke="#00D4FF"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
    />
    <path
      d="M4 19H20"
      stroke="#14B8A6"
      strokeWidth="1.8"
      strokeLinecap="round"
    />
  </svg>
);

export const SpeakerIcon: React.FC<{ active?: boolean }> = ({
  active = true,
}) => (
  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
    <path d="M2 6H5L9 3V13L5 10H2V6Z" fill={active ? "#E2E8F0" : "#64748B"} />
    {active ? (
      <path
        d="M11.5 5.2C12.5 6.4 12.5 9.6 11.5 10.8"
        stroke="#00D4FF"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    ) : (
      <path
        d="M11 6L14 10M14 6L11 10"
        stroke="#EF4444"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    )}
  </svg>
);

export const KeyframeDiamond: React.FC<{ active?: boolean }> = ({
  active = false,
}) => (
  <svg viewBox="0 0 12 12" fill="none" className="w-2.5 h-2.5">
    <rect
      x="6"
      y="1.2"
      width="6.8"
      height="6.8"
      transform="rotate(45 6 1.2)"
      fill={active ? "#00D4FF" : "none"}
      stroke={active ? "#00D4FF" : "#94A3B8"}
      strokeWidth="1.2"
    />
  </svg>
);

export const HeadphoneIcon: React.FC = () => (
  <svg viewBox="0 0 16 16" fill="none" className="w-3.5 h-3.5">
    <path
      d="M3 9V8C3 5.2 5.2 3 8 3C10.8 3 13 5.2 13 8V9"
      stroke="#94A3B8"
      strokeWidth="1.5"
      strokeLinecap="round"
    />
    <rect x="2" y="8.5" width="2.5" height="4.5" rx="1" fill="#F1F5F9" />
    <rect x="11.5" y="8.5" width="2.5" height="4.5" rx="1" fill="#F1F5F9" />
  </svg>
);
