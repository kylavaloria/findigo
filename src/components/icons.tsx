type P = { size?: number; color?: string };
const base = (size = 20) => ({ width: size, height: size, viewBox: "0 0 24 24", fill: "none", "aria-hidden": true as const });

/**
 * Findigo mark: a ring (the lens you find things through) holding a four-point
 * star (Stellar). One colour, so it works on light and dark panels.
 */
export const Logo = ({ size = 22, color = "currentColor" }: { size?: number; color?: string }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
    <circle cx="12" cy="12" r="9.25" fill="none" stroke={color} strokeWidth="3.5" />
    <path d="M12 7.2c.42 2.6 2.2 4.38 4.8 4.8-2.6.42-4.38 2.2-4.8 4.8-.42-2.6-2.2-4.38-4.8-4.8 2.6-.42 4.38-2.2 4.8-4.8z" fill={color} />
  </svg>
);

export const SearchIcon = ({ size, color = "currentColor" }: P) => (
  <svg {...base(size)}>
    <circle cx="11" cy="11" r="6.5" stroke={color} strokeWidth="2" />
    <path d="M16 16l4.5 4.5" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </svg>
);
export const ArrowRight = ({ size = 18, color = "currentColor" }: P) => (
  <svg {...base(size)}>
    <path d="M5 12h14M13 6l6 6-6 6" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const CheckIcon = ({ size = 18, color = "currentColor" }: P) => (
  <svg {...base(size)}>
    <path d="M5 12.5l4.5 4.5L19 7.5" stroke={color} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const AlertIcon = ({ size = 18, color = "#C23B3B" }: P) => (
  <svg {...base(size)}>
    <circle cx="12" cy="12" r="9" stroke={color} strokeWidth="2" />
    <path d="M12 7.5v5.5M12 16.5v.01" stroke={color} strokeWidth="2.2" strokeLinecap="round" />
  </svg>
);
export const ExternalIcon = ({ size = 16, color = "currentColor" }: P) => (
  <svg {...base(size)}>
    <path d="M14 5h5v5M19 5l-8 8M18 14v4a1 1 0 01-1 1H6a1 1 0 01-1-1V7a1 1 0 011-1h4" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
export const WalletIcon = ({ size = 18, color = "currentColor" }: P) => (
  <svg {...base(size)}>
    <rect x="3" y="6" width="18" height="13" rx="3" stroke={color} strokeWidth="2" />
    <path d="M16 12.5h2M3 9h15a3 3 0 013 3" stroke={color} strokeWidth="2" strokeLinecap="round" />
  </svg>
);

/** One icon per category. */
export function CategoryIcon({ category, size = 22 }: { category: string; size?: number }) {
  const c = "currentColor";
  const p = { stroke: c, strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, fill: "none" };
  switch (category) {
    case "shop":
      return (
        <svg {...base(size)}>
          <path d="M5 8h14l-1.2 11H6.2z" {...p} />
          <path d="M9 8V6.5a3 3 0 016 0V8" {...p} />
        </svg>
      );
    case "book":
      return (
        <svg {...base(size)}>
          <rect x="4" y="5" width="16" height="15" rx="2.5" {...p} />
          <path d="M4 10h16M9 3v4M15 3v4" {...p} />
        </svg>
      );
    case "services":
      return (
        <svg {...base(size)}>
          <circle cx="12" cy="8" r="3.5" {...p} />
          <path d="M5 20c1.3-3.5 4-5 7-5s5.7 1.5 7 5" {...p} />
        </svg>
      );
    case "learn":
      return (
        <svg {...base(size)}>
          <path d="M3 9l9-4 9 4-9 4z" {...p} />
          <path d="M7 11v4.5c1.5 1.3 3.2 2 5 2s3.5-.7 5-2V11" {...p} />
        </svg>
      );
    case "create":
      return (
        <svg {...base(size)}>
          <path d="M12 3l2.4 5.6L20 11l-5.6 2.4L12 19l-2.4-5.6L4 11l5.6-2.4z" {...p} />
        </svg>
      );
    case "send-pay":
      return (
        <svg {...base(size)}>
          <rect x="3" y="6" width="18" height="12" rx="2.5" {...p} />
          <path d="M3 10h18M7 15h3" {...p} />
        </svg>
      );
    case "save":
      return (
        <svg {...base(size)}>
          <path d="M4 17l5-5 4 3 7-8" {...p} />
          <path d="M15 7h5v5" {...p} />
        </svg>
      );
    case "play":
      return (
        <svg {...base(size)}>
          <rect x="3" y="7" width="18" height="11" rx="5" {...p} />
          <path d="M8 11v3M6.5 12.5h3M15.5 12h.01M17.5 14h.01" {...p} />
        </svg>
      );
    default:
      return (
        <svg {...base(size)}>
          <circle cx="12" cy="12" r="8" {...p} />
        </svg>
      );
  }
}

export const Spinner = () => <span className="spinner" aria-hidden />;
