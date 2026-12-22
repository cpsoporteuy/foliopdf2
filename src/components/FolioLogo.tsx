import React from 'react';

interface FolioLogoProps {
  className?: string;
  animated?: boolean;
}

export const FolioLogo: React.FC<FolioLogoProps> = ({ className = 'h-10 w-10', animated = false }) => {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 512 512"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect width="512" height="512" rx="118" fill="#151A22" />
      <rect
        x="148"
        y="84"
        width="240"
        height="312"
        rx="28"
        fill="#1B2330"
        stroke="#60A5FA"
        strokeOpacity="0.32"
        strokeWidth="10"
        className={animated ? 'folio-logo-back-sheet' : undefined}
      />
      <g className={animated ? 'folio-logo-front-sheet' : undefined}>
        <path
          d="M124 136C124 120.536 136.536 108 152 108H304L372 176V392C372 407.464 359.464 420 344 420H152C136.536 420 124 407.464 124 392V136Z"
          fill="#1D2430"
          stroke="#60A5FA"
          strokeWidth="16"
          strokeLinejoin="round"
        />
        <path
          d="M300 110V164C300 172.837 307.163 180 316 180H370"
          stroke="#60A5FA"
          strokeWidth="14"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <path
          d="M174 218H288"
          stroke="#E8ECF2"
          strokeWidth="20"
          strokeLinecap="round"
          className={animated ? 'folio-logo-line folio-logo-line-1' : undefined}
        />
        <path
          d="M174 268H322"
          stroke="#939FAE"
          strokeWidth="18"
          strokeLinecap="round"
          className={animated ? 'folio-logo-line folio-logo-line-2' : undefined}
        />
        <path
          d="M174 318H302"
          stroke="#939FAE"
          strokeWidth="18"
          strokeLinecap="round"
          className={animated ? 'folio-logo-line folio-logo-line-3' : undefined}
        />
        <path
          d="M174 368H246"
          stroke="#60A5FA"
          strokeWidth="20"
          strokeLinecap="round"
          className={animated ? 'folio-logo-line folio-logo-line-4' : undefined}
        />
      </g>
    </svg>
  );
};
