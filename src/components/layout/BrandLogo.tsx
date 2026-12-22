import React from 'react';
import { cn } from '../../lib/utils';

export const BrandLogo: React.FC<{ className?: string; showTagline?: boolean }> = ({
  className,
  showTagline = false,
}) => (
  <div className={cn('flex items-center gap-2.5 select-none', className)}>
    <div className="relative flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-primary/40 bg-[#0B0E17] shadow-glow">
      <svg viewBox="0 0 36 36" className="h-5 w-5" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="logo-g" x1="4" y1="4" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#8B5CF6" />
            <stop offset="100%" stopColor="#38BDF8" />
          </linearGradient>
        </defs>
        <path
          d="M18 4L30 13L25.5 29H10.5L6 13L18 4Z"
          stroke="url(#logo-g)"
          strokeWidth="2"
          fill="url(#logo-g)"
          fillOpacity="0.14"
        />
        <path
          d="M18 4V18M30 13L18 18M25.5 29L18 18M10.5 29L18 18M6 13L18 18"
          stroke="#94A3B8"
          strokeWidth="1.2"
          strokeOpacity="0.55"
        />
        <circle cx="18" cy="4" r="2.2" fill="#F8FAFC" />
        <circle cx="30" cy="13" r="1.9" fill="#38BDF8" />
        <circle cx="25.5" cy="29" r="1.9" fill="#8B5CF6" />
        <circle cx="10.5" cy="29" r="1.9" fill="#6366F1" />
        <circle cx="6" cy="13" r="1.9" fill="#38BDF8" />
        <circle cx="18" cy="18" r="3" fill="url(#logo-g)" />
      </svg>
    </div>
    <div className="flex flex-col leading-none">
      <span className="text-[15px] font-semibold tracking-tight text-foreground">
        Repo<span className="text-primary">Atlas</span>
      </span>
      {showTagline && (
        <span className="mt-0.5 text-[10px] font-medium tracking-wide text-muted-foreground">
          Understand Any Codebase. Visually.
        </span>
      )}
    </div>
  </div>
);

export const GitHubIcon: React.FC<{ className?: string }> = ({ className = 'h-4 w-4' }) => (
  <svg viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden="true">
    <path d="M12 .5C5.648.5.5 5.648.5 12c0 5.084 3.292 9.397 7.865 10.917.575.106.785-.25.785-.556 0-.274-.01-1-.016-1.962-3.199.695-3.874-1.542-3.874-1.542-.523-1.329-1.277-1.683-1.277-1.683-1.044-.713.079-.699.079-.699 1.154.081 1.762 1.185 1.762 1.185 1.026 1.758 2.692 1.25 3.348.956.104-.743.402-1.25.73-1.538-2.554-.29-5.238-1.277-5.238-5.683 0-1.255.448-2.281 1.184-3.085-.119-.291-.513-1.46.112-3.044 0 0 .966-.309 3.164 1.179a11.02 11.02 0 0 1 2.88-.387c.977.004 1.961.132 2.88.387 2.196-1.488 3.16-1.179 3.16-1.179.627 1.584.233 2.753.114 3.044.738.804 1.183 1.83 1.183 3.085 0 4.417-2.688 5.389-5.25 5.674.413.355.781 1.057.781 2.13 0 1.538-.014 2.778-.014 3.156 0 .309.208.668.791.555C20.212 21.392 23.5 17.081 23.5 12 23.5 5.648 18.352.5 12 .5Z" />
  </svg>
);

