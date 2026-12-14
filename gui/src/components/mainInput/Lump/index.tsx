import { LumpToolbar } from "./LumpToolbar/LumpToolbar";

/**
 * Simplified toolbar component that only shows the toolbar without expansion
 */
export function Lump() {
  return (
    <div className="mx-1">
      <div className="px-1 pb-1">
        <LumpToolbar />
      </div>
    </div>
  );
}
