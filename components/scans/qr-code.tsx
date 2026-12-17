import { create } from "qrcode";
import { useMemo } from "react";

/** Blank squares around the code, which phones need to find its edges. */
const QUIET = 4;

/** A scan code drawn as dark squares on white, in both looks and in print. */
export function QrCode({
  value,
  label,
  className = "",
}: {
  value: string;
  label: string;
  className?: string;
}) {
  const { path, size } = useMemo(() => {
    const { modules } = create(value, { errorCorrectionLevel: "M" });
    let squares = "";
    for (let row = 0; row < modules.size; row++)
      for (let column = 0; column < modules.size; column++)
        if (modules.get(row, column))
          squares += `M${column + QUIET} ${row + QUIET}h1v1h-1z`;
    return { path: squares, size: modules.size + QUIET * 2 };
  }, [value]);

  return (
    <svg
      viewBox={`0 0 ${size} ${size}`}
      role="img"
      aria-label={label}
      shapeRendering="crispEdges"
      className={className}
    >
      <rect width={size} height={size} className="fill-code-paper" />
      <path d={path} className="fill-code-ink" />
    </svg>
  );
}
