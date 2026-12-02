"use client";

// Onglet Manuscrit : LaTeX final avec bouton de copie, sections markdown
// + LaTeX, brouillon v0 pour comparaison de raffinement.

import { useState } from "react";
import { Check, Copy, FileText } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import type { OrchestraRunResult } from "@/lib/orchestra/types";

async function copyToClipboard(text: string, label: string): Promise<void> {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copié dans le presse-papiers.`);
  } catch {
    toast.error("Copie impossible (presse-papiers indisponible).");
  }
}

function CopyButton({ text, label }: { text: string; label: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    await copyToClipboard(text, label);
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };
  return (
    <Button size="sm" variant="outline" onClick={onCopy} aria-label={`Copier ${label}`}>
      {copied ? <Check className="mr-1 h-3.5 w-3.5" /> : <Copy className="mr-1 h-3.5 w-3.5" />}
      {copied ? "Copié" : "Copier"}
    </Button>
  );
}

export function ManuscriptView({ result }: { result: OrchestraRunResult }) {
  return (
    <div className="space-y-3">
      <div className="rounded-md border border-border/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">Abstract ({result.abstractText.split(/\s+/).length} mots)</p>
          <CopyButton text={result.abstractText} label="l'abstract" />
        </div>
        <p className="mt-1 text-xs text-muted-foreground">{result.abstractText}</p>
      </div>

      <div className="rounded-md border border-border/60 p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-sm font-semibold">
            LaTeX final vN ({result.finalLatex.split("\n").length} lignes ·{" "}
            {result.template.documentClass.slice(0, 40)}…)
          </p>
          <CopyButton text={result.finalLatex} label="le LaTeX final" />
        </div>
        <pre className="mt-2 max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">
          {result.finalLatex}
        </pre>
      </div>

      <div className="space-y-2">
        <p className="text-sm font-semibold">
          <FileText className="mr-1 inline h-4 w-4" /> Sections (aperçu markdown + LaTeX)
        </p>
        {result.sections.map((s) => (
          <details key={s.id} className="rounded-md border border-border/60 p-3" open={s.id === "introduction"}>
            <summary className="cursor-pointer text-sm font-semibold">
              {s.heading}
              {s.citationsUsed.length > 0 && (
                <span className="ml-2 font-mono text-[10px] text-muted-foreground">
                  {s.citationsUsed.length} citation(s)
                </span>
              )}
            </summary>
            <div className="mt-2 space-y-2">
              <div className="max-h-96 overflow-y-auto rounded-md bg-muted/50 p-3 text-xs whitespace-pre-wrap">
                {s.markdownPreview}
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <Badge variant="outline" className="font-mono text-[10px]">
                    LaTeX de la section
                  </Badge>
                  <CopyButton text={s.latexCode} label={`la section ${s.heading}`} />
                </div>
                <pre className="max-h-72 overflow-auto rounded-md bg-muted p-3 text-xs">{s.latexCode}</pre>
              </div>
            </div>
          </details>
        ))}
      </div>

      <details>
        <summary className="cursor-pointer text-sm font-medium">
          Brouillon brut v0 (delta de raffinement, {result.initialLatex.split("\n").length} lignes)
        </summary>
        <pre className="mt-2 max-h-96 overflow-auto rounded-md bg-muted p-3 text-xs">
          {result.initialLatex}
        </pre>
      </details>
    </div>
  );
}
