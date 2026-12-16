interface AivenueSignetProps {
  /** Size of the square mark in pixels */
  size?: number;
  /** Additional CSS classes; the mark takes its colour from `currentColor` */
  className?: string;
}

/**
 * The Aivenue mark without text. The notch is drawn at reduced opacity so the
 * mark keeps its two tones in any theme colour.
 */
export default function AivenueSignet({
  size = 32,
  className = "",
}: AivenueSignetProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path fill="currentColor" d="M1 28 13 4h6l12 24h-8L16 13 9 28z" />
      <path fill="currentColor" fillOpacity={0.55} d="m12 28 4-9 4 9z" />
    </svg>
  );
}
