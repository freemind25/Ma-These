// ThesisFrame — Paper Orchestra : client API typé côté UI.
// Contrats PO-1 (à respecter à la lettre) :
//   POST /api/orchestra            { ideaMd, experimentalLogMd, config, liveLiterature,
//                                    semanticScholarApiKey?, enrichAi? } → { data: run }
//   GET  /api/orchestra            → { data: RunSummary[] }
//   GET  /api/orchestra/[id]       → { data: { ..., result: OrchestraRunResult | null } }
//   POST /api/orchestra/literature { query, cutoffDate?, limit?, semanticScholarApiKey? }
//                                  → { data: { papers, sourceUsed } }
//   POST /api/orchestra/export     { runId, format } → pièce jointe binaire

import { toast } from "sonner";

import type { LiteraturePaper, OrchestraRunResult } from "@/lib/orchestra/types";

// ── Réponses API ──────────────────────────────────────────────

export interface RunSummary {
  id: string;
  title: string;
  templateId: string;
  language: string;
  engineUsed: string;
  overallScore: number;
  decision: string;
  createdAt: string;
}

/** Réponse POST /api/orchestra : le résultat complet est fusionné avec les métadonnées. */
export type OrchestraPostData = OrchestraRunResult & {
  durationMs: number;
  aiWarning?: string;
  livePapersFetched: number;
};

export interface RunDetailData {
  id: string;
  title: string;
  templateId: string;
  language: string;
  engineUsed: string;
  modelUsed: string;
  overallScore: number;
  decision: string;
  createdAt: string;
  result: OrchestraRunResult | null;
}

export type LiteratureSourceUsed = "semantic_scholar" | "arxiv" | "none";

export interface LiteraturePreviewData {
  papers: LiteraturePaper[];
  sourceUsed: LiteratureSourceUsed;
}

export type OrchestraExportFormat = "overleaf" | "tex" | "bib" | "docx" | "md";

export const ORCHESTRA_EXPORT_FORMATS: {
  format: OrchestraExportFormat;
  label: string;
  variant: "default" | "outline";
}[] = [
  { format: "overleaf", label: "Overleaf (.zip)", variant: "default" },
  { format: "tex", label: ".tex", variant: "outline" },
  { format: "bib", label: ".bib", variant: "outline" },
  { format: "docx", label: ".docx", variant: "outline" },
  { format: "md", label: ".md", variant: "outline" },
];

// ── Helpers ───────────────────────────────────────────────────

/** Requête de littérature par défaut, dérivée du titre idea.md (premier heading #). */
export function deriveLiteratureQuery(ideaMd: string): string {
  const headingLine = ideaMd
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.startsWith("#"));
  if (headingLine) {
    const cleaned = headingLine
      .replace(/^#+\s*/, "")
      .replace(/[#*_`]/g, "")
      .replace(/\s*:\s*.*/, "")
      .trim();
    if (cleaned.length >= 4) return cleaned.slice(0, 140);
  }
  const firstLine = ideaMd
    .split("\n")
    .map((line) => line.trim())
    .find((line) => line.length >= 8);
  return (firstLine ?? "").replace(/^#+\s*/, "").slice(0, 140);
}

/** Date FR compacte pour l'historique. */
export function formatRunDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("fr-FR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Télécharge un export : blob → object URL → ancre → revoke. */
export async function downloadExport(
  runId: string,
  format: OrchestraExportFormat
): Promise<void> {
  let res: Response;
  try {
    res = await fetch("/api/orchestra/export", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ runId, format }),
    });
  } catch {
    toast.error("Erreur réseau pendant l'export.");
    return;
  }
  if (!res.ok) {
    let message = "Export impossible.";
    try {
      const data = (await res.json()) as { error?: string };
      if (data.error) message = data.error;
    } catch {
      /* corps non JSON */
    }
    toast.error(message);
    return;
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = disposition.match(/filename="([^"]+)"/);
  const filename = match?.[1] ?? `paper-orchestra-${format}`;
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  URL.revokeObjectURL(url);
}
