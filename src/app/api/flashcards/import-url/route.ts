import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { db } from "@/lib/db";
import { generateScholarcyFlashcard } from "@/lib/flashcards/engine";
import { mergeOptions, saveInputToRowData } from "@/lib/flashcards/store";
import { parseHtmlToMarkdown } from "@/lib/flashcards/document-parser";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// POST /api/flashcards/import-url — import web/arXiv (v2, S17)
// Récupère une URL publique, convertit le HTML en Markdown,
// lance l'analyse déterministe locale. Garde-fou SSRF ajouté
// (boucle / réseau privé / lien metadata bloqués — durcissement
// absent de la source). Aucune redondance : 0 route import-url
// existante dans le dépôt.
// Corps : { url, folder?, save?, options? }
// ═══════════════════════════════════════════════════════════════

const MIN_TEXT_LENGTH = 200;
const MAX_FETCH_BYTES = 8 * 1024 * 1024; // 8 Mo

const importUrlSchema = z.object({
  url: z.string().trim().min(8).max(2_048),
  folder: z.string().max(120).optional(),
  save: z.boolean().optional().default(false),
  options: z
    .object({
      readingStyle: z
        .enum(["one_liner", "bulleted", "school", "general", "undergrad", "researcher"])
        .optional(),
      highlightCount: z.number().int().min(3).max(10).optional(),
      focusTopics: z.array(z.string().max(80)).max(5).optional(),
      thirdPerson: z.boolean().optional(),
      extractTablesAndFigures: z.boolean().optional(),
    })
    .optional(),
});

/** Garde-fou SSRF : URL publiques uniquement. */
function isBlockedHost(hostname: string): boolean {
  const h = hostname.toLowerCase().replace(/\.$/, "");
  if (h === "localhost" || h.endsWith(".localhost") || h.endsWith(".local") || h.endsWith(".internal")) {
    return true;
  }
  // Littéraux IPv4 privés/réservés
  const ipv4 = h.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4) {
    const [a, b] = [Number(ipv4[1]), Number(ipv4[2])];
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true; // link-local + metadata cloud
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a >= 224) return true; // multicast / réservé
  }
  // IPv6 boucle / link-local / ULA
  if (/^\[?::1\]?$/.test(h) || h.startsWith("fc") || h.startsWith("fd") || h.startsWith("fe80")) {
    return true;
  }
  return false;
}

export async function POST(request: NextRequest) {
  try {
    const validated = importUrlSchema.parse(await request.json());
    const rawUrl = validated.url;

    let parsedUrl: URL;
    try {
      parsedUrl = new URL(rawUrl);
    } catch {
      return NextResponse.json({ error: "URL invalide." }, { status: 400 });
    }
    if (parsedUrl.protocol !== "http:" && parsedUrl.protocol !== "https:") {
      return NextResponse.json(
        { error: "URL invalide (doit commencer par http:// ou https://)." },
        { status: 400 }
      );
    }
    if (isBlockedHost(parsedUrl.hostname)) {
      return NextResponse.json(
        { error: "URL refusée — les adresses locales ou privées ne sont pas accessibles." },
        { status: 403 }
      );
    }

    const folder = validated.folder?.trim().slice(0, 120) || "Import Web";
    const options = mergeOptions(validated.options);

    const startedAt = Date.now();
    const resp = await fetch(parsedUrl.toString(), {
      headers: {
        "User-Agent": "ThesisFrameFlashcards/2.0 (+research-reader)",
        Accept: "text/html,text/plain,application/xhtml+xml;q=0.9,*/*;q=0.8",
      },
      redirect: "follow",
      signal: AbortSignal.timeout(20_000),
    });

    if (!resp.ok) {
      return NextResponse.json(
        { error: `Impossible de récupérer l'URL (${resp.status} ${resp.statusText}).` },
        { status: 502 }
      );
    }

    const contentType = resp.headers.get("content-type") ?? "";
    const rawBody = (await resp.text()).slice(0, MAX_FETCH_BYTES);
    const text = contentType.includes("text/plain") ? rawBody : parseHtmlToMarkdown(rawBody);

    if (text.trim().length < MIN_TEXT_LENGTH) {
      return NextResponse.json(
        {
          error:
            "Contenu textuel insuffisant extrait depuis cette URL (page protégée par paywall ou rendue côté client).",
        },
        { status: 422 }
      );
    }

    const flashcard = generateScholarcyFlashcard(text.trim(), options, folder, {
      sourceFormat: "url",
      sourceUrl: rawUrl,
    });

    if (validated.save) {
      const saved = await db.flashcard.create({
        data: saveInputToRowData({
          title: flashcard.title,
          authors: flashcard.authors,
          year: flashcard.year,
          language: flashcard.language,
          folder,
          notes: "",
          sourceText: flashcard.sourceText,
          wordCount: flashcard.wordCount,
          qualityScore: flashcard.qualityScore,
          engineUsed: flashcard.engineUsed,
          options,
          analysis: flashcard as unknown as Record<string, unknown>,
        }),
        select: { id: true },
      });
      flashcard.id = saved.id;
    }

    return NextResponse.json({
      data: {
        flashcard,
        extractedLength: text.length,
        durationMs: Date.now() - startedAt,
        saved: validated.save,
      },
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return NextResponse.json(
        { error: "Requête d'import URL invalide.", details: error.flatten() },
        { status: 400 }
      );
    }
    if (error instanceof Error && error.name === "TimeoutError") {
      return NextResponse.json(
        { error: "Délai dépassé lors de la récupération de l'URL (20 s)." },
        { status: 504 }
      );
    }
    console.error("[POST /api/flashcards/import-url] Error:", error);
    return NextResponse.json(
      { error: "Erreur lors de l'import depuis l'URL." },
      { status: 500 }
    );
  }
}
