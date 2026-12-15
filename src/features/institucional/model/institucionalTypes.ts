export type InstitutionalSlug =
  | "privacidade"
  | "termos"
  | "cookies"
  | "seguranca"
  | "ajuda"
  | "sobre";

export interface DocumentTable {
  caption: string;
  headers: string[];
  rows: string[][];
}

export interface DocumentSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  table?: DocumentTable;
  callout?: {
    label: string;
    role: "focus" | "work" | "personal" | "habit" | "urgent";
    text: string;
  };
}

export interface InstitutionalDocument {
  slug: Exclude<InstitutionalSlug, "ajuda">;
  eyebrow: string;
  title: string;
  summary: string;
  updatedAt: string;
  highlights: { label: string; value: string }[];
  sections: DocumentSection[];
}

export type HelpCategoryId =
  | "todos"
  | "primeiros-passos"
  | "rotina"
  | "escrita-estudos"
  | "ia-integracoes"
  | "conta-dados";

export interface HelpCategory {
  id: HelpCategoryId;
  label: string;
}

export interface HelpArticle {
  id: string;
  category: Exclude<HelpCategoryId, "todos">;
  title: string;
  summary: string;
  steps: string[];
  troubleshooting: string;
  appRoute?: { href: string; label: string };
  keywords: string[];
}
