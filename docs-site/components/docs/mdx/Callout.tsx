/**
 * Styled like the extension's out-of-usage notice: a raised panel with a
 * coloured border and a square lamp in the colour of its kind
 */
const variants = {
  info: { lamp: "bg-ruby dark:bg-rose", border: "aiv-callout--info" },
  tip: { lamp: "bg-[#2f9e68] dark:bg-[#3fb67a]", border: "aiv-callout--tip" },
  warning: {
    lamp: "bg-[#c9851f] dark:bg-[#e8a33d]",
    border: "aiv-callout--warning",
  },
  note: { lamp: "bg-black/40 dark:bg-white/40", border: "aiv-callout--note" },
};

export function Callout({
  variant = "info",
  children,
}: {
  variant?: keyof typeof variants;
  children: React.ReactNode;
}) {
  const config = variants[variant] || variants.info;

  return (
    <div
      role="note"
      className={`aiv-callout ${config.border} my-5 flex gap-3 rounded-xl p-4`}
    >
      <span
        aria-hidden="true"
        className={`mt-[7px] h-2 w-2 flex-shrink-0 ${config.lamp}`}
      />
      <div className="flex-1 text-sm [&>p:last-child]:mb-0">{children}</div>
    </div>
  );
}
