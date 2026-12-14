import { resolveLocalizedHref, type Locale } from "@/lib/i18n";

export function MdxLink({
  href,
  children,
  locale = "en",
  ...props
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { locale?: Locale }) {
  if (href?.startsWith("/") && !href.startsWith("//")) {
    const internalPath = href.startsWith("/docs") ? href : `/docs${href}`;
    href = resolveLocalizedHref(internalPath, locale);
  }

  return (
    <a href={href} {...props}>
      {children}
    </a>
  );
}
