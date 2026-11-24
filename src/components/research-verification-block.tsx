"use client";

// ═══════════════════════════════════════════════════════════════
// Ma Thèse — Bloc « Vérification des citations » (deep-research)
// Affiche le résultat du stage vérificateur (inspiration Feynman, MIT) :
// statut honnête PASS / PASS_WITH_NOTES / BLOCKED, résumé, contrôles
// effectués (quoi et comment), orphelins et désaccords de titres.
// Affichage seul — la source de vérité est la provenance persistée en base.
// ═══════════════════════════════════════════════════════════════

import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { ChevronDown, ChevronUp, ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";

/** Forme minimale de l'audit (CitationAudit côté serveur) — découplage UI. */
export interface VerificationBlockData {
  status: "PASS" | "PASS_WITH_NOTES" | "BLOCKED";
  summary: string;
  inlineCitations?: number[];
  sourceEntries?: number[];
  orphanCitations?: number[];
  orphanSources?: number[];
  titleMismatches?: { index: number; claimed?: string; resolved?: string }[];
  checks?: string[];
  checked?: number;
  notChecked?: number;
  latencyMs?: number;
}

interface ResearchVerificationBlockProps {
  verification: VerificationBlockData;
  slug?: string;
  provenanceId?: string | null;
}

const STATUS_META = {
  PASS: {
    label: "Vérifié",
    icon: ShieldCheck,
    badge: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-400 border-emerald-500/30",
    iconClass: "text-emerald-600 dark:text-emerald-400",
  },
  PASS_WITH_NOTES: {
    label: "Vérifié avec réserves",
    icon: ShieldAlert,
    badge: "bg-amber-500/15 text-amber-700 dark:text-amber-400 border-amber-500/30",
    iconClass: "text-amber-600 dark:text-amber-400",
  },
  BLOCKED: {
    label: "Vérification bloquée",
    icon: ShieldX,
    badge: "bg-red-500/15 text-red-700 dark:text-red-400 border-red-500/30",
    iconClass: "text-red-600 dark:text-red-400",
  },
} as const;

export function ResearchVerificationBlock({
  verification,
  slug,
  provenanceId,
}: ResearchVerificationBlockProps) {
  const [open, setOpen] = useState(false);
  const meta = STATUS_META[verification.status] ?? STATUS_META.PASS_WITH_NOTES;
  const Icon = meta.icon;

  const orphanCitations = verification.orphanCitations ?? [];
  const orphanSources = verification.orphanSources ?? [];
  const titleMismatches = verification.titleMismatches ?? [];

  return (
    <Card className="border-primary/20">
      <CardHeader className="pb-2 pt-4 px-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-sm">
            <Icon className={`h-4 w-4 ${meta.iconClass}`} aria-hidden />
            Vérification des citations
          </CardTitle>
          <div className="flex items-center gap-2">
            <Badge variant="outline" className={`text-[11px] ${meta.badge}`}>
              {meta.label}
            </Badge>
            {typeof verification.latencyMs === "number" && (
              <span className="text-[10px] text-muted-foreground">
                {(verification.latencyMs / 1000).toFixed(1)} s
              </span>
            )}
          </div>
        </div>
      </CardHeader>
      <CardContent className="px-4 pb-4 pt-0 space-y-2">
        <p className="text-xs text-muted-foreground">{verification.summary}</p>

        {slug && (
          <p className="text-[11px] text-muted-foreground">
            Provenance du run : <span className="font-mono">{slug}</span>
            {provenanceId ? (
              <>
                {" — "}enregistrée (<span className="font-mono">{provenanceId.slice(0, 10)}…</span>)
              </>
            ) : (
              " — non enregistrée (erreur de persistance)"
            )}
          </p>
        )}

        {verification.checks && verification.checks.length > 0 && (
          <div>
            <Button
              variant="ghost"
              size="sm"
              className="h-7 gap-1 px-2 text-xs text-muted-foreground"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
            >
              {open ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
              {open ? "Masquer les contrôles" : "Détail des contrôles effectués"}
            </Button>
            {open && (
              <div className="mt-2 space-y-3 rounded-lg border bg-muted/30 p-3">
                <ul className="space-y-1.5 text-xs text-muted-foreground">
                  {verification.checks.map((c, i) => (
                    <li key={i} className="flex items-start gap-2">
                      <span aria-hidden className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-muted-foreground/60" />
                      {c}
                    </li>
                  ))}
                </ul>

                {(orphanCitations.length > 0 || orphanSources.length > 0) && (
                  <div className="text-xs">
                    <p className="font-medium text-foreground mb-1">Citations non ancrées</p>
                    {orphanCitations.length > 0 && (
                      <p className="text-muted-foreground">
                        Citées dans le corps mais absentes de la liste :{" "}
                        {orphanCitations.map((n) => `[${n}]`).join(", ")}
                      </p>
                    )}
                    {orphanSources.length > 0 && (
                      <p className="text-muted-foreground">
                        Listées mais jamais citées :{" "}
                        {orphanSources.map((n) => `[${n}]`).join(", ")}
                      </p>
                    )}
                  </div>
                )}

                {titleMismatches.length > 0 && (
                  <div className="text-xs">
                    <p className="font-medium text-foreground mb-1">Titres en désaccord (DOI/arXiv résolus vers un autre papier)</p>
                    <ul className="space-y-1 text-muted-foreground">
                      {titleMismatches.map((m) => (
                        <li key={m.index}>
                          [{m.index}] « {m.claimed?.slice(0, 120) || "?"} » ≠ « {m.resolved?.slice(0, 120) || "?"} »
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}
