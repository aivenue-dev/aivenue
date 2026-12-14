import { cn } from "../util/cn";

interface ProviderIconProps {
  /** A file in the logos folder; a ".mono.svg" mark takes the text color */
  icon?: string;
  className?: string;
  alt?: string;
}

export function ProviderIcon({ icon, className, alt = "" }: ProviderIconProps) {
  if (!window.vscMediaUrl || !icon) {
    return <span className={cn("inline-block shrink-0", className)} />;
  }
  const src = `${window.vscMediaUrl}/logos/${icon}`;
  if (icon.endsWith(".mono.svg")) {
    const mask = `url("${src}") center / contain no-repeat`;
    return (
      <span
        role={alt ? "img" : undefined}
        aria-label={alt || undefined}
        aria-hidden={alt ? undefined : true}
        className={cn("inline-block shrink-0 bg-current", className)}
        style={{ mask, WebkitMask: mask }}
      />
    );
  }
  return (
    <img
      src={src}
      alt={alt}
      className={cn("shrink-0 object-contain", className)}
    />
  );
}
