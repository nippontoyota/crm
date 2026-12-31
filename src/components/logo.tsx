/**
 * Toyota three-ellipse mark. Renders in `currentColor`, so wrap it in a parent
 * with a `text-*` class (or inside a coloured tile) to pick the shade.
 * Set the height with `className`; width scales automatically.
 */
export function Logo({ className = "h-9" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 146 107"
      xmlns="http://www.w3.org/2000/svg"
      aria-label="Toyota"
      role="img"
      className={`w-auto shrink-0 ${className}`}
    >
      <g fill="none" stroke="currentColor" strokeWidth="6">
        <ellipse cx="73" cy="53.5" rx="69" ry="49" />
        <ellipse cx="73" cy="53.5" rx="41" ry="11" />
        <ellipse cx="73" cy="53.5" rx="11" ry="36" />
      </g>
    </svg>
  );
}
