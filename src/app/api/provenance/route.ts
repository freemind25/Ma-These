import { NextRequest, NextResponse } from "next/server";
import { z } from "zod/v4";
import { createHash } from "node:crypto";
import { db } from "@/lib/db";
import {
  parseProvenanceMarkers,
  extractNumericFacts,
  validateProvenanceLedger,
  provenanceLedgerToMarkdown,
  buildAuthorshipDeclaration,
  type ProvenanceAuthorship,
  type ProvenanceClaim,
  type ProvenanceEvidence,
  type ProvenanceLedgerData,
  type ProvenanceReportingCoverage,
  type ProvenanceConsistency,
} from "@/lib/provenance/registries";

export const runtime = "nodejs";

// ═══════════════════════════════════════════════════════════════
// GET  /api/provenance — liste des registres de provenance
//   ?id=   → registre complet (JSON parsé + déclaration)
//   ?id=…&export=markdown → export Markdown (text/plain)
// POST /api/provenance — crée un registre depuis un texte balisé
//   { scope, scopeId?, title, rawText, authorship, reportingCoverage? }
//   Les claims sont parsés côté serveur et hachés (SHA-256) ; le texte
//   brut n'est PAS archivé (seuls des extraits tronqués le sont).
// PATCH /api/provenance?id= — bascule la vérification humaine d'un claim
//   { claimId } → status verifie / non_verifie
// DELETE /api/provenance?id= — supprime le registre
// ═══════════════════════════════════════════════════════════════

const authorshipSchema = z.object({
  contributor: z.string().max(200).default(""),
  creditRoles: z.array(z.string().max(80)).max(14).default([]),
  aiUsage: z.string().max(4000).default(""),
  aiTools: z.array(z.string().max(120)).max(20).default([]),
});

const postSchema = z.object({
  scope: z.enum(["chapitre", "article", "manuel"]).default("manuel"),
  scopeId: z.string().max(64).optional(),
  title: z.string().min(1, "Le titre du registre est requis.").max(300),
  rawText: z
    .string()
    .min(20, "Le texte balisé est trop court (min 20 caractères).")
    .max(400_000, "Le texte balisé dépasse la limite (400 000 caractères)."),
  authorship: authorshipSchema.default({
    contributor: "",
    creditRoles: [],
    aiUsage: "",
    aiTools: [],
  }),
  reportingCoverage: z
    .object({
      guideline: z.string().max(200).default(""),
      sectionsCovered: z.array(z.string().max(200)).max(40).default([]),
      gaps: z.array(z.string().max(200)).max(40).default([]),
    })
    .default({ guideline: "", sectionsCovered: [], gaps: [] }),
});

function hashClaim(text: string): string {
  return createHash("sha256").update(text, "utf8").digest("hex");
}

/** Parse le JSON stocké en base (patron JSON-dans-String) avec replis sûrs. */
function parseJson<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function ledgerToResponse(row: {
  id: string;
  scope: string;
  scopeId: string | null;
  title: string;
  claimCount: number;
  evidenceCount: number;
  verifiedCount: number;
  claims: string;
  evidences: string;
  consistency: string;
  authorship: string;
  reportingCoverage: string;
  createdAt: Date;
  updatedAt: Date;
}) {
  const claims = parseJson<ProvenanceClaim[]>(row.claims, []);
  const evidences = parseJson<ProvenanceEvidence[]>(row.evidences, []);
  const consistency = parseJson<ProvenanceConsistency>(row.consistency, {
    numericFacts: [],
    issues: [],
  });
  const authorship = parseJson<ProvenanceAuthorship>(row.authorship, {
    contributor: "",
    creditRoles: [],
    aiUsage: "",
    aiTools: [],
  });
  const reportingCoverage = parseJson<ProvenanceReportingCoverage>(row.reportingCoverage, {
    guideline: "",
    sectionsCovered: [],
    gaps: [],
  });
  const data: ProvenanceLedgerData = {
    title: row.title,
    scope: row.scope,
    claims,
    evidences,
    consistency,
    authorship,
    reportingCoverage,
  };
  return {
    id: row.id,
    scope: row.scope,
    scopeId: row.scopeId,
    title: row.title,
    claimCount: row.claimCount,
    evidenceCount: row.evidenceCount,
    verifiedCount: row.verifiedCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    data,
    validation: validateProvenanceLedger(data),
    declaration: buildAuthorshipDeclaration(authorship, {
      title: row.title,
      claimCount: claims.length,
      verifiedCount: row.verifiedCount,
    }),
  };
}

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  const exportFormat = url.searchParams.get("export");

  if (!id) {
    const rows = await db.provenanceLedger.findMany({
      orderBy: { createdAt: "desc" },
      take: 50,
      select: {
        id: true,
        scope: true,
        scopeId: true,
        title: true,
        claimCount: true,
        evidenceCount: true,
        verifiedCount: true,
        createdAt: true,
      },
    });
    return NextResponse.json({ data: rows });
  }

  const row = await db.provenanceLedger.findUnique({ where: { id } });
  if (!row) {
    return NextResponse.json({ error: "Registre introuvable." }, { status: 404 });
  }

  const parsed = ledgerToResponse(row);

  if (exportFormat === "markdown") {
    return new NextResponse(provenanceLedgerToMarkdown(parsed.data, row.verifiedCount), {
      headers: { "Content-Type": "text/plain; charset=utf-8" },
    });
  }

  return NextResponse.json(parsed);
}

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
  }

  const parsedBody = postSchema.safeParse(body);
  if (!parsedBody.success) {
    const msg = parsedBody.error.issues[0]?.message || "Paramètres invalides.";
    return NextResponse.json({ error: msg }, { status: 400 });
  }
  const input = parsedBody.data;

  const { claims, evidences, issues: parseIssues } = parseProvenanceMarkers(input.rawText);
  if (claims.length === 0) {
    return NextResponse.json(
      {
        error:
          "Aucun claim détecté : annotez le texte avec [claim:C001][evidence:E001] avant d'enregistrer.",
        parseIssues,
      },
      { status: 422 }
    );
  }

  // Hachage SHA-256 de chaque claim (extrait normalisé + identifiant).
  const hashedClaims: ProvenanceClaim[] = claims.map((c) => ({
    ...c,
    hash: hashClaim(`${c.id}|${c.excerpt}`),
  }));

  const numericFacts = extractNumericFacts(input.rawText);
  const consistency: ProvenanceConsistency = {
    numericFacts,
    issues: parseIssues,
  };

  const ledgerData: ProvenanceLedgerData = {
    title: input.title,
    scope: input.scope,
    claims: hashedClaims,
    evidences,
    consistency,
    authorship: input.authorship,
    reportingCoverage: input.reportingCoverage,
  };
  const validation = validateProvenanceLedger(ledgerData);

  const row = await db.provenanceLedger.create({
    data: {
      scope: input.scope,
      scopeId: input.scopeId ?? null,
      title: input.title,
      claimCount: hashedClaims.length,
      evidenceCount: evidences.length,
      verifiedCount: 0,
      claims: JSON.stringify(hashedClaims),
      evidences: JSON.stringify(evidences),
      consistency: JSON.stringify(consistency),
      authorship: JSON.stringify(input.authorship),
      reportingCoverage: JSON.stringify(input.reportingCoverage),
    },
  });

  return NextResponse.json(
    {
      id: row.id,
      claimCount: hashedClaims.length,
      evidenceCount: evidences.length,
      parseIssues,
      validation,
      message: `Registre enregistré : ${hashedClaims.length} claim(s) haché(s), ${evidences.length} evidence(s).`,
    },
    { status: 201 }
  );
}

export async function PATCH(request: NextRequest) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Paramètre id requis." }, { status: 400 });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Corps de requête JSON invalide." }, { status: 400 });
  }
  const patchSchema = z.object({
    claimId: z.string().min(1).max(12),
  });
  const parsedBody = patchSchema.safeParse(body);
  if (!parsedBody.success) {
    return NextResponse.json({ error: "claimId requis." }, { status: 400 });
  }

  const row = await db.provenanceLedger.findUnique({ where: { id } });
  if (!row) {
    return NextResponse.json({ error: "Registre introuvable." }, { status: 404 });
  }

  const claims = parseJson<ProvenanceClaim[]>(row.claims, []);
  const claim = claims.find((c) => c.id === parsedBody.data.claimId);
  if (!claim) {
    return NextResponse.json(
      { error: `Claim ${parsedBody.data.claimId} introuvable.` },
      { status: 404 }
    );
  }
  claim.status = claim.status === "verifie" ? "non_verifie" : "verifie";
  const verifiedCount = claims.filter((c) => c.status === "verifie").length;

  await db.provenanceLedger.update({
    where: { id },
    data: { claims: JSON.stringify(claims), verifiedCount },
  });

  return NextResponse.json({
    claimId: claim.id,
    status: claim.status,
    verifiedCount,
    message:
      claim.status === "verifie"
        ? `Claim ${claim.id} marqué vérifié par un humain.`
        : `Claim ${claim.id} remis en attente de vérification.`,
  });
}

export async function DELETE(request: NextRequest) {
  const url = new URL(request.url);
  const id = url.searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Paramètre id requis." }, { status: 400 });
  }
  const existing = await db.provenanceLedger.findUnique({ where: { id }, select: { id: true } });
  if (!existing) {
    return NextResponse.json({ error: "Registre introuvable." }, { status: 404 });
  }
  await db.provenanceLedger.delete({ where: { id } });
  return NextResponse.json({ ok: true, message: "Registre supprimé." });
}
