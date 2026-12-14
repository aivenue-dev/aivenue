import { resolveHref } from "./resolveHref";

export const languages = { en: "English", fr: "Français", es: "Español" };
export type Locale = keyof typeof languages;
export const translatedLocales = ["fr", "es"] as const;

export function docsRoute(slug?: string[]): { locale: Locale; path: string[] } {
  const [first, ...rest] = slug ?? [];
  if (first === "fr" || first === "es") {
    return { locale: first, path: rest.length ? rest : ["index"] };
  }
  return { locale: "en", path: slug?.length ? slug : ["index"] };
}

export function docsHref(locale: Locale, slug: string): string {
  const path = slug === "index" ? "" : `/${slug}`;
  return locale === "en" ? path || "/" : `/${locale}${path}`;
}

export function resolveLocalizedHref(path: string, locale: Locale): string {
  if (path === "/docs") return docsHref(locale, "index");
  if (path.startsWith("/docs/")) return docsHref(locale, path.slice(6));
  return resolveHref(path);
}

const messages = {
  Language: ["Langue", "Idioma"],
  "IDE Extensions": ["Extensions IDE", "Extensiones del IDE"],
  "Getting Started": ["Premiers pas", "Primeros pasos"],
  Features: ["Fonctionnalités", "Funciones"],
  Agent: ["Agent", "Agente"],
  Chat: ["Chat", "Chat"],
  Autocomplete: ["Saisie semi-automatique", "Autocompletado"],
  Edit: ["Modification", "Edición"],
  Customize: ["Personnalisation", "Personalización"],
  "Model Providers": ["Fournisseurs de modèles", "Proveedores de modelos"],
  "Popular Providers": ["Fournisseurs populaires", "Proveedores populares"],
  "More Providers": ["Autres fournisseurs", "Más proveedores"],
  "Model Roles": ["Rôles des modèles", "Roles de los modelos"],
  "Deep Dives": ["Sujets avancés", "Temas avanzados"],
  Reference: ["Référence", "Referencia"],
  Guides: ["Guides", "Guías"],
  Help: ["Aide", "Ayuda"],
  Docs: ["Documentation", "Documentación"],
  "Toggle menu": ["Afficher ou masquer le menu", "Mostrar u ocultar el menú"],
  "Search...": ["Rechercher…", "Buscar…"],
  "Search documentation...": [
    "Rechercher dans la documentation…",
    "Buscar en la documentación…",
  ],
  "Loading search index...": ["Chargement de l’index…", "Cargando el índice…"],
  "No results found.": ["Aucun résultat.", "No se encontraron resultados."],
  Results: ["Résultats", "Resultados"],
  "All pages": ["Toutes les pages", "Todas las páginas"],
  "Copy page": ["Copier la page", "Copiar página"],
  Copied: ["Copié", "Copiado"],
  "On this page": ["Sur cette page", "En esta página"],
  "This page is available in English.": [
    "Cette page est disponible en anglais.",
    "Esta página está disponible en inglés.",
  ],
} satisfies Record<string, [string, string]>;

export function translate(locale: Locale, source: string): string {
  const entry = Object.hasOwn(messages, source)
    ? messages[source as keyof typeof messages]
    : undefined;
  return locale === "en" || !entry ? source : entry[locale === "fr" ? 0 : 1];
}
