import JSZip from "jszip";
import { NextRequest, NextResponse } from "next/server";
import { ZodError } from "zod/v4";
import { z } from "zod/v4";
import {
  analyzeOfficeXml,
  buildAuditLog,
  mergeGuardReports,
  type ZoteroGuardReport,
} from "@/lib/docx/zotero-guard";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/docx-zotero — « Gardien Zotero & Mendeley » pour DOCX.
//   Corps multipart/form-data avec SOIT un fichier .docx (champ
//   "file"), SOIT du XML OOXML brut (champ texte "xml").
//   Pour un .docx : décompression JSZip puis analyse ordonnée des
//   parties word/document.xml, word/footnotes.xml et
//   word/endnotes.xml (si présentes) ; les rapports sont fusionnés.
//   Détecte les field codes Zotero/Mendeley/ZOTERO_BIBL et signale
//   les champs orphelins (begin sans end) qui corrompent le DOCX à
//   l'édition. Réponse : { filename, parts, merged, auditLog }.
// GET  /api/docx-zotero — sonde de disponibilité.
// ═══════════════════════════════════════════════════════════════

const DOCX_PARTS = ["word/document.xml", "word/footnotes.xml", "word/endnotes.xml"] as const;
const MAX_FILE_BYTES = 50 * 1024 * 1024; // 50 Mo

const xmlSchema = z
  .string()
  .min(1, "XML OOXML fourni vide.")
  .max(20_000_000, "XML OOXML trop volumineux (max 20 Mo).");

interface GuardPartResult {
  part: string;
  report: ZoteroGuardReport;
}

/** Analyse les parties Word d'une archive DOCX déjà décompressée. */
async function analyzeDocxParts(zip: JSZip): Promise<GuardPartResult[]> {
  const parts: GuardPartResult[] = [];
  for (const part of DOCX_PARTS) {
    const entry = zip.file(part);
    if (!entry) continue;
    const xml = await entry.async("string");
    parts.push({ part, report: analyzeOfficeXml(xml) });
  }
  return parts;
}

export async function GET() {
  return NextResponse.json({ ok: true, endpoint: "docx-zotero" });
}

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData();
    const file = formData.get("file");
    const xmlRaw = formData.get("xml");

    const hasFile = file instanceof File;
    const xmlText = typeof xmlRaw === "string" ? xmlRaw : "";

    if (!hasFile && xmlText.trim().length === 0) {
      return NextResponse.json(
        {
          error:
            "Requête invalide : fournissez un fichier .docx (champ « file ») ou du XML OOXML brut (champ « xml »).",
        },
        { status: 400 }
      );
    }

    // ── Cas 1 : fichier .docx (prioritaire si les deux champs sont envoyés) ──
    if (hasFile) {
      const filename = file.name;
      if (!filename.toLowerCase().endsWith(".docx")) {
        return NextResponse.json(
          {
            error:
              "Extension non prise en charge : le gardien Zotero/Mendeley n'analyse que des fichiers .docx.",
          },
          { status: 400 }
        );
      }
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: "Fichier trop volumineux (max 50 Mo)." },
          { status: 413 }
        );
      }

      const buffer = Buffer.from(await file.arrayBuffer());
      let zip: JSZip;
      try {
        zip = await JSZip.loadAsync(buffer);
      } catch {
        return NextResponse.json(
          { error: "Fichier DOCX invalide : archive ZIP illisible ou corrompue." },
          { status: 422 }
        );
      }

      const parts = await analyzeDocxParts(zip);
      if (parts.length === 0) {
        return NextResponse.json(
          {
            error:
              "Archive DOCX lisible mais aucune partie word/document.xml, word/footnotes.xml ou word/endnotes.xml trouvée.",
          },
          { status: 422 }
        );
      }

      const merged = mergeGuardReports(parts.map((p) => p.report));
      const auditLog = buildAuditLog(filename, buffer.byteLength, merged);

      return NextResponse.json({ filename, parts, merged, auditLog });
    }

    // ── Cas 2 : XML OOXML brut collé ─────────────────────────────
    const validated = xmlSchema.parse(xmlText);
    const report = analyzeOfficeXml(validated);
    const byteLength = new TextEncoder().encode(validated).length;

    return NextResponse.json({
      filename: null,
      parts: [{ part: "xml-fourni", report }],
      merged: report,
      auditLog: buildAuditLog("xml-fourni", byteLength, report),
    });
  } catch (error) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { error: "XML OOXML fourni invalide.", details: error.flatten() },
        { status: 400 }
      );
    }
    console.error("[POST /api/docx-zotero] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'analyse Zotero/Mendeley du document." },
      { status: 500 }
    );
  }
}
