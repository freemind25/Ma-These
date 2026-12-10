import { NextRequest, NextResponse } from "next/server";
import {
  deleteAllArtifacts,
  deleteArtifact,
  getArtifact,
  listArtifacts,
  saveArtifact,
} from "@/lib/artifacts/shelf";

// ═══════════════════════════════════════════════════════════════
// /api/apinex/artifacts — Étagère d'artefacts du doctorant
// (candidat P4, trace AO DEERFLOW-ANALYSIS-20261210).
//
//   GET            → { artifacts: [métadonnées SANS contenu], total }
//   GET ?id=…      → { artifact } (contenu complet inclus)
//   POST           { title?, content, kind? } → { artifact } (201)
//                    — contenu tronqué à 60 000 caractères par la lib,
//                      jamais rejeté pour taille (400 uniquement si vide)
//   DELETE         ?id=… OU body { all: true } → { ok, deleted }
//
// Suppression PHYSIQUE mais toujours explicite (l'UI confirme) :
// une étagère de documents n'est pas la mémoire du doctorant
// (oubli doux). Les erreurs renvoient un JSON { error } clair,
// jamais de stack trace.
// ═══════════════════════════════════════════════════════════════

export const dynamic = "force-dynamic";

// ── GET : liste (métadonnées) ou artefact complet (?id=…) ──
export async function GET(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");
    if (id) {
      const artifact = await getArtifact(id);
      if (!artifact) {
        return NextResponse.json({ error: "Artefact introuvable" }, { status: 404 });
      }
      return NextResponse.json({ artifact });
    }
    const artifacts = await listArtifacts();
    return NextResponse.json({ artifacts, total: artifacts.length });
  } catch {
    return NextResponse.json(
      { error: "Impossible de lire l'étagère d'artefacts" },
      { status: 500 }
    );
  }
}

// ── POST : enregistrement manuel (ou programmé via la lib) ──
export async function POST(request: NextRequest) {
  try {
    const body = (await request.json().catch(() => null)) as {
      title?: unknown;
      content?: unknown;
      kind?: unknown;
    } | null;

    const content = typeof body?.content === "string" ? body.content : "";
    if (content.trim().length === 0) {
      return NextResponse.json(
        { error: "Le contenu de l'artefact est requis" },
        { status: 400 }
      );
    }

    const artifact = await saveArtifact({
      title: body?.title,
      content,
      kind: body?.kind,
      source: "manuel",
    });
    if (!artifact) {
      return NextResponse.json(
        { error: "Impossible d'enregistrer l'artefact" },
        { status: 500 }
      );
    }
    return NextResponse.json({ artifact }, { status: 201 });
  } catch {
    return NextResponse.json(
      { error: "Impossible d'enregistrer l'artefact" },
      { status: 500 }
    );
  }
}

// ── DELETE : suppression explicite d'un artefact (?id=…) ou de tous ──
export async function DELETE(request: NextRequest) {
  try {
    const id = request.nextUrl.searchParams.get("id");

    if (id) {
      const deleted = await deleteArtifact(id);
      if (!deleted) {
        return NextResponse.json({ error: "Artefact introuvable" }, { status: 404 });
      }
      return NextResponse.json({ ok: true, deleted });
    }

    const body = (await request.json().catch(() => null)) as {
      all?: unknown;
    } | null;
    if (body && body.all === true) {
      const deleted = await deleteAllArtifacts();
      return NextResponse.json({ ok: true, deleted });
    }

    return NextResponse.json(
      { error: "Paramètre requis : ?id=<id de l'artefact> ou body { all: true }" },
      { status: 400 }
    );
  } catch {
    return NextResponse.json(
      { error: "Impossible d'effectuer la suppression" },
      { status: 500 }
    );
  }
}
