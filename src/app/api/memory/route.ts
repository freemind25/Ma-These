import { NextRequest, NextResponse } from "next/server";
import {
  forgetAllFacts,
  forgetFact,
  getActiveMemoryFacts,
  persistManualFact,
} from "@/lib/ai/memory";

// ═══════════════════════════════════════════════════════════════
// /api/memory — Mémoire long terme du doctorant (pattern DeerMem).
//
//   GET     → { facts: [faits actifs triés desc], total }
//   POST    { content, scope? } → { fact, duplicate } (400 si vide / > 3000)
//   DELETE  ?id=… OU body { all: true } → oubli doux { ok, forgotten }
//
// L'oubli est TOUJOURS doux (forgottenAt), jamais de suppression physique.
// Les erreurs renvoient un JSON { error } avec des codes clairs, jamais de
// stack trace.
// ═══════════════════════════════════════════════════════════════

export const dynamic = "force-dynamic";

// Longueur max d'un fait soumis via POST (garde-fou API ; la lib tronque
// ensuite chaque fait à 300 caractères).
const MAX_POST_CONTENT_CHARS = 3000;

// ── GET : liste des faits actifs (les plus récents d'abord) ──
export async function GET() {
  try {
    const facts = await getActiveMemoryFacts();
    return NextResponse.json({ facts, total: facts.length });
  } catch {
    return NextResponse.json(
      { error: "Impossible de lire la mémoire du doctorant" },
      { status: 500 }
    );
  }
}

// ── POST : création d'un fait manuel ──
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      content?: unknown;
      scope?: unknown;
    } | null;

    const content = typeof body?.content === "string" ? body.content.trim() : "";
    if (!content) {
      return NextResponse.json(
        { error: "Le contenu du fait est requis" },
        { status: 400 }
      );
    }
    if (content.length > MAX_POST_CONTENT_CHARS) {
      return NextResponse.json(
        { error: `Le contenu ne doit pas dépasser ${MAX_POST_CONTENT_CHARS} caractères` },
        { status: 400 }
      );
    }

    const scope = typeof body?.scope === "string" ? body.scope : "projet";
    const persisted = await persistManualFact(content, scope);
    if (!persisted) {
      return NextResponse.json(
        { error: "Impossible d'enregistrer le fait" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      { fact: persisted.fact, duplicate: persisted.duplicate },
      { status: 201 }
    );
  } catch {
    return NextResponse.json(
      { error: "Impossible d'enregistrer le fait" },
      { status: 500 }
    );
  }
}

// ── DELETE : oubli doux d'un fait (?id=…) ou de tous ({ all: true }) ──
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");

    if (id) {
      const forgotten = await forgetFact(id);
      return NextResponse.json({ ok: true, forgotten });
    }

    const body = (await request.json().catch(() => null)) as {
      all?: unknown;
    } | null;
    if (body && body.all === true) {
      const forgotten = await forgetAllFacts();
      return NextResponse.json({ ok: true, forgotten });
    }

    return NextResponse.json(
      { error: "Paramètre requis : ?id=<id du fait> ou body { all: true }" },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Impossible d'effectuer l'oubli" },
      { status: 500 }
    );
  }
}
