import { LOGO_BACKGROUND, LOGO_COLOR, LOGO_PATH, LOGO_PATH_SMALL } from './logoShape';

interface LogoProps {
  className?: string;
  animated?: boolean;
  /** For less than 48 pixels, with a wider cut. */
  small?: boolean;
}

/** White over the blue of the brand, the same in both themes. */
export function Logo({ className = 'size-16', animated = false, small = false }: LogoProps) {
  return (
    <svg viewBox='0 0 512 512' className={className} aria-hidden data-logo>
      <rect width='512' height='512' rx='116' fill={LOGO_BACKGROUND} />
      <path d={small ? LOGO_PATH_SMALL : LOGO_PATH} fill={LOGO_COLOR} className={animated ? 'logo-in' : undefined} />
    </svg>
  );
}
