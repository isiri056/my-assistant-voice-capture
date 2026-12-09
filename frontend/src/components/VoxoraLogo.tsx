import React from 'react';

interface VoxoraLogoProps {
  className?: string;
  size?: number;
}

export const VoxoraLogo: React.FC<VoxoraLogoProps> = ({ className = '', size = 28 }) => {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect width="32" height="32" rx="8" fill="#78845A" />
      <rect x="7" y="13" width="2.4" height="6" rx="1.2" fill="#F2EEE4" />
      <rect x="11.5" y="9" width="2.4" height="14" rx="1.2" fill="#F2EEE4" />
      <rect x="16" y="6.5" width="2.4" height="19" rx="1.2" fill="#FFFFFF" />
      <rect x="20.5" y="10.5" width="2.4" height="11" rx="1.2" fill="#F2EEE4" />
      <rect x="25" y="13.5" width="2" height="5" rx="1" fill="#D9D0BD" />
    </svg>
  );
};
