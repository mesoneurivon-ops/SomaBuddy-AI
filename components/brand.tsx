import Link from "next/link";

export function Brand({ light = false }: { light?: boolean }) {
  return (
    <Link
      className={`brand${light ? " brand-light" : ""}`}
      href="/"
      aria-label="SomaBuddy home"
    >
      <span className="brand-mark" aria-hidden="true">
        <svg viewBox="0 0 40 40" fill="none">
          <path
            d="M20 5.5c-7.7 0-13.2 5.7-13.2 13.1 0 4 1.7 7.3 4.5 9.5v5.8l5.8-2.2c.9.2 1.9.4 2.9.4 7.7 0 13.2-5.7 13.2-13.1S27.7 5.5 20 5.5Z"
            fill="currentColor"
          />
          <path
            d="M14.4 20.2c1.4-2.2 2.8-2.2 4.2 0s2.8 2.2 4.2 0 2.8-2.2 4.2 0"
            stroke="#fff"
            strokeWidth="2"
            strokeLinecap="round"
          />
          <circle cx="14.6" cy="14.8" r="1.3" fill="#fff" />
          <circle cx="25.4" cy="14.8" r="1.3" fill="#fff" />
        </svg>
      </span>
      <span className="brand-name">SomaBuddy</span>
    </Link>
  );
}
