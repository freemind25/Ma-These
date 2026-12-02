"use client";

/**
 * Notice détaillée de l'Audit Survey (DAS) — bouton « ? » intégré à l'en-tête du module.
 * Ouvre un Dialog scrollable : présentation, pas à pas, protocole 4×4 complet,
 * échelle 1–5, agrégation et verdicts, signaux mesurés/non mesurés, conseils
 * d'amélioration par famille, FAQ.
 */

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from "@/components/ui/accordion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  HelpCircle,
  Gauge,
  BookOpen,
  Lightbulb,
  CheckCircle2,
  XCircle,
  Download,
  ClipboardCopy,
  ShieldCheck,
  ScanSearch,
  ArrowUpDown,
} from "lucide-react";

const FAMILIES = [
  {
    key: "BSC",
    nom: "Citation scientifique équilibrée",
    en: "Balanced Scholarly Citation Quality",
    objet:
      "Comment vos affirmations s'appuient-elles sur les sources ? La famille BSC mesure la densité et la justice de votre appareil de citations.",
    criteres: [
      {
        label: "Soutien au niveau de l'affirmation",
        mesure:
          "Repère les phrases d'affirmation (verbes factuels : « montre », « démontre », « révèle »…) et calcule le ratio de celles qui portent une citation.",
        conseil:
          "Chaque affirmation factuelle ou comparative doit porter une citation ([n], (Auteur, année) ou \\cite). Relisez les phrases d'affirmation sans référence.",
      },
      {
        label: "Fidélité et exactitude de l'attribution",
        mesure:
          "Vérifie que toute citation citée dans le corps résout dans la bibliographie — comptage des références orphelines (citée mais absente de la biblio) et des entrées jamais citées.",
        conseil:
          "Toute citation doit résoudre dans la bibliographie : corrigez les numéros ou auteurs orphelins et ajoutez la section « Références » si elle manque.",
      },
      {
        label: "Couverture et qualité de la synthèse multi-références",
        mesure:
          "Compte les groupes de citations qui mobilisent plusieurs sources dans un même appel — la matérialisation d'une vraie synthèse plutôt que d'un résumé source par source.",
        conseil:
          "Regroupez les travaux concurrents dans un même appel ([12,13] ou (A, 2020 ; B, 2021)) pour matérialiser la synthèse.",
      },
      {
        label: "Équilibre et non-redondance de la distribution",
        mesure:
          "Entropie normalisée de la distribution des références (0 = une seule source domine, 1 = parfaitement uniforme) et part de la référence dominante.",
        conseil:
          "Diversifiez les sources : si une référence dépasse ~15 % des appels, équilibrez en citant les travaux alternatifs au sein de chaque thème.",
      },
    ],
  },
  {
    key: "MAR",
    nom: "Fiabilité des artefacts",
    en: "Manuscript Artifact Reliability",
    objet:
      "Le manuscrit est-il présentable et complet ? La famille MAR vérifie les artefacts matériels : citations bien formées, figures, titres, composants requis.",
    criteres: [
      {
        label: "Intégrité de la présentation des citations et références",
        mesure:
          "Détecte le style d'appel (numérique [n] vs auteur-année) et pénalise les mélanges de styles dans un même manuscrit.",
        conseil:
          "Adoptez un style unique (numérique OU auteur-année) et une entrée bibliographique pour chaque appel.",
      },
      {
        label: "Qualité figures/tableaux et intégration textuelle",
        mesure:
          "Compte les figures et tableaux (« Figure 1 : », « Tableau 2 : », tableaux markdown) et vérifie qu'ils sont repris au moins deux fois dans le texte (légende + discussion).",
        conseil:
          "Chaque figure ou tableau doit être légendé ET discuté dans le texte (« la figure 2 montre… ») ; un artefact non mentionné est un artefact orphelin.",
      },
      {
        label: "Mise en forme et professionnalisme de la disposition",
        mesure:
          "Analyse la hiérarchie des titres markdown (# → ## → ###) et signale les sauts de niveau (par exemple # puis ###) qui cassent la structure.",
        conseil:
          "Conservez une hiérarchie de titres sans saut de niveau ; renumérotez vos sections pour une progression propre.",
      },
      {
        label: "Complétude des composants du manuscrit",
        mesure:
          "Vérifie la présence des composants attendus d'un survey : résumé, introduction, corps taxonomique, discussion, conclusion, bibliographie.",
        conseil:
          "Un survey complet comporte résumé, introduction, corps taxonomique, discussion, conclusion et bibliographie.",
      },
    ],
  },
  {
    key: "TSQ",
    nom: "Synthèse taxonomique",
    en: "Taxonomic Synthesis Quality",
    objet:
      "Votre revue organise-t-elle vraiment le champ ? La famille TSQ évalue la couverture du domaine et la capacité à construire une typologie et à en tirer des lacunes.",
    criteres: [
      {
        label: "Couverture de l'espace de recherche",
        mesure:
          "Densité de références uniques rapportée à la longueur — un survey solide mobilise un large éventail de travaux.",
        conseil:
          "Élargissez la couverture : mobilisez davantage de travaux uniques par thème, y compris les résultats contradictoires.",
      },
      {
        label: "Clarté de la taxonomie et contrôle des frontières",
        mesure:
          "Cherche les marqueurs de typologie (« taxonomie », « typologie », « classe », « famille », « catégorie », « nous classons », « trois familles »…) et la profondeur d'imbrication.",
        conseil:
          "Rendez la taxonomie explicite (typologie, familles, critères de classement) et annoncez-la dès l'introduction.",
      },
      {
        label: "Organisation et cohérence fonctionnelle",
        mesure:
          "Équilibre du volume entre sections — une organisation fonctionnelle donne des sections comparables, sans section écrasée ni gonflée.",
        conseil:
          "Rééquilibrez vos sections : éclatez les trop longues, fusionnez les trop courtes, alignez les niveaux.",
      },
      {
        label: "Pouvoir de synthèse et analyse des gaps",
        mesure:
          "Compte les marqueurs de lacunes (« lacune », « gap », « absence de », « peu d'études », « ouvert »…) et les comparatifs explicites (« comparé à », « contrairement », « à la différence de »).",
        conseil:
          "Formulez explicitement les lacunes du champ et confrontez les travaux entre eux : c'est la valeur ajoutée d'une revue.",
      },
    ],
  },
  {
    key: "HDQ",
    nom: "Rédaction hiérarchique",
    en: "Hierarchical Drafting Quality",
    objet:
      "La prose progresse-t-elle comme un texte de synthèse ? La famille HDQ juge l'écriture : alignement titre-corps, progression, précision, prose plutôt que listes.",
    criteres: [
      {
        label: "Alignement des objectifs multi-niveaux",
        mesure:
          "Compare l'écho entre le titre du manuscrit, les titres de sections et le contenu — un texte aligné annonce et tient ses promesses.",
        conseil:
          "Faites écho aux termes du titre dans vos sections et introduisez chaque section par son objectif.",
      },
      {
        label: "Progression argumentative des paragraphes",
        mesure:
          "Densité des connecteurs discursifs (« cependant », « en revanche », « ainsi », « en synthèse », « par conséquent »…) qui guident le lecteur.",
        conseil:
          "Structurez les paragraphes (idée → preuve → transition) et usez des connecteurs pour guider la progression.",
      },
      {
        label: "Spécificité atomique des affirmations",
        mesure:
          "Détecte les chiffres, unités, métriques (12 %, 45 ms, F1) contre les formulations vagues (« beaucoup », « significatif », « important » sans preuve).",
        conseil:
          "Quantifiez vos affirmations (pourcentages, effectifs, métriques) plutôt que des qualificatifs vagues.",
      },
      {
        label: "Synthèse locale et écriture non énumérative",
        mesure:
          "Mesure la part des mots dans des listes à puces vs la prose continue — un survey de qualité synthèse en prose, il n'énumère pas.",
        conseil:
          "Réécrivez les listes en prose synthétique : le survey se lit comme un texte argumenté, pas comme un catalogue.",
      },
    ],
  },
];

const ECHELLE = [
  {
    note: "5",
    sens: "Conforme aux standards de publication — le signal mesuré est au niveau attendu d'une revue soumise à un éditeur.",
  },
  {
    note: "4",
    sens: "Bon — de légères retouches suffisent ; le signal est présent avec quelques exceptions.",
  },
  {
    note: "3",
    sens: "Acceptable mais perfectible — le signal existe de façon inégale ; le conseil du critère indique quoi renforcer.",
  },
  {
    note: "2",
    sens: "Insuffisant — le signal est rare ou parti ; révision ciblée du point documenté nécessaire.",
  },
  {
    note: "1",
    sens: "Défaillant — le composant est absent ou contradictoire ; révision profonde, souvent en amont du texte.",
  },
];

const VERDICTS = [
  { seuil: "≥ 4,50", verdict: "Excellent — prêt pour une revue publication-oriented", cls: "bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-300" },
  { seuil: "3,50 – 4,49", verdict: "Solide — retouches ciblées recommandées", cls: "bg-teal-100 text-teal-800 dark:bg-teal-900/40 dark:text-teal-300" },
  { seuil: "2,50 – 3,49", verdict: "Moyen — révision substantielle nécessaire", cls: "bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-300" },
  { seuil: "1,50 – 2,49", verdict: "Fragile — révision profonde requise", cls: "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-300" },
  { seuil: "< 1,50", verdict: "Incomplet — restructuration nécessaire", cls: "bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-300" },
];

export function DasEvalHelpDialog() {
  const [open, setOpen] = useState(false);

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="h-11 w-11 shrink-0 rounded-full border text-muted-foreground hover:bg-primary/10 hover:text-primary md:h-8 md:w-8"
          aria-label="Notice détaillée de l'Audit Survey (DAS)"
          title="Notice détaillée — comment fonctionne l'audit DAS-Eval"
        >
          <HelpCircle className="h-4 w-4" />
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-lg">
            <Gauge className="h-5 w-5 text-primary" />
            Notice — Audit Survey (DAS)
          </DialogTitle>
          <DialogDescription className="text-left">
            Tout ce que la grille DAS-Eval mesure, comment la lire et comment
            améliorer votre revue de littérature critère par critère.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          {/* ── Présentation ── */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <BookOpen className="h-4 w-4 text-primary" />
              1. À quoi sert cet audit ?
            </h3>
            <p className="text-muted-foreground">
              L&apos;<strong>Audit Survey (DAS)</strong> évalue la <strong>forme
              académique</strong> de votre revue de littérature ou de votre article
              de synthèse : appareil de citations, artefacts (figures, tableaux,
              titres), organisation taxonomique et qualité rédactionnelle. La grille
              est empruntée au protocole <strong>DAS-Eval</strong> (Xu et al.,
              arXiv 2608.18034 — dépôt ZhikaiXu24/DAS) : <strong>4 familles × 4
              critères</strong>, échelle 1–5.
            </p>
            <div className="flex flex-wrap gap-2">
              <Badge variant="secondary" className="gap-1">
                <ShieldCheck className="h-3 w-3" /> Local déterministe
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <XCircle className="h-3 w-3" /> Sans appel IA ni réseau
              </Badge>
              <Badge variant="secondary" className="gap-1">
                <ArrowUpDown className="h-3 w-3" /> Mêmes entrées → mêmes sorties
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">
              À la différence des modules IA (Vérification Citations, Atelier
              Scholia « peer »), cet audit est <strong>instantané, gratuit et
              reproductible</strong> : le calcul se fait entièrement sur votre
              appareil, à partir de signaux mesurables du texte. Il complète la
              relecture de fond, il ne la remplace pas.
            </p>
          </section>

          <Separator />

          {/* ── Pas à pas ── */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <ScanSearch className="h-4 w-4 text-primary" />
              2. Utilisation pas à pas
            </h3>
            <ol className="list-decimal space-y-1.5 pl-5 text-muted-foreground">
              <li>
                <strong>Collez votre manuscrit</strong> dans l&apos;onglet
                « Manuscrit » — chapitre de revue de littérature de thèse ou article
                de synthèse, en markdown ou texte brut. Minimum <strong>40 mots</strong>
                (le compteur de mots passe au rouge au-dessous du seuil et le bouton
                est désactivé).
              </li>
              <li>
                <strong>Formats de citations reconnus</strong> : numérique
                <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">[12]</code>,
                auteur-année
                <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">(Aker &amp; Mbiti, 2010)</code>,
                LaTeX
                <code className="mx-1 rounded bg-muted px-1 py-0.5 text-xs">{"\\cite{cle}"}</code>.
                Adoptez <strong>un seul style</strong> pour tout le manuscrit.
              </li>
              <li>
                <strong>Ajoutez la section « Références »</strong> si possible : elle
                permet de vérifier l&apos;attribution (aucune citation orpheline) et
                l&apos;équilibre de distribution.
              </li>
              <li>
                Cliquez sur <strong>« Lancer l&apos;audit DAS-Eval »</strong> — le
                résultat s&apos;affiche en moins d&apos;une seconde, sans appel
                réseau.
              </li>
              <li>
                <strong>Lisez le rapport</strong> (onglet « Rapport ») : note globale,
                verdict, 4 jauges familiales, puis 16 cartes critères avec signaux
                mesurés et conseils. Exportez via <ClipboardCopy className="inline h-3 w-3" /> Copier
                ou <Download className="inline h-3 w-3" /> Markdown.
              </li>
            </ol>
          </section>

          <Separator />

          {/* ── Protocole 4×4 ── */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <Gauge className="h-4 w-4 text-primary" />
              3. Le protocole — 4 familles × 4 critères
            </h3>
            <p className="text-muted-foreground">
              Chaque critère reçoit une <strong>note entière de 1 à 5</strong> ;
              chaque famille un sous-total <strong>4–20</strong> ; le Total Avg est la
              moyenne non pondérée des 16 critères (agrégation du protocole DAS-Eval).
              Dépliez chaque famille pour voir ce que le moteur mesure exactement.
            </p>
            <Accordion type="multiple" className="w-full">
              {FAMILIES.map((fam) => (
                <AccordionItem key={fam.key} value={fam.key}>
                  <AccordionTrigger className="text-left text-sm">
                    <span>
                      <Badge variant="outline" className="mr-2 font-mono">{fam.key}</Badge>
                      {fam.nom}
                      <span className="ml-1 text-xs font-normal text-muted-foreground">
                        ({fam.en})
                      </span>
                    </span>
                  </AccordionTrigger>
                  <AccordionContent className="space-y-3">
                    <p className="text-xs text-muted-foreground">{fam.objet}</p>
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead className="w-[38%]">Critère</TableHead>
                          <TableHead>Ce que le moteur mesure</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {fam.criteres.map((c) => (
                          <TableRow key={c.label}>
                            <TableCell className="align-top text-xs font-medium">
                              {c.label}
                            </TableCell>
                            <TableCell className="align-top text-xs text-muted-foreground">
                              {c.mesure}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </AccordionContent>
                </AccordionItem>
              ))}
            </Accordion>
          </section>

          <Separator />

          {/* ── Échelle + verdicts ── */}
          <section className="space-y-3">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <ArrowUpDown className="h-4 w-4 text-primary" />
              4. Lire la note — échelle 1–5 et verdicts
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              <div className="space-y-1.5">
                {ECHELLE.map((e) => (
                  <div key={e.note} className="flex items-start gap-2 text-xs">
                    <Badge variant="outline" className="h-5 w-5 justify-center p-0 font-mono">
                      {e.note}
                    </Badge>
                    <span className="text-muted-foreground">{e.sens}</span>
                  </div>
                ))}
              </div>
              <div className="space-y-1.5">
                {VERDICTS.map((v) => (
                  <div key={v.seuil} className="flex items-center gap-2 text-xs">
                    <span className={`shrink-0 rounded-md px-2 py-0.5 font-semibold ${v.cls}`}>
                      {v.seuil}
                    </span>
                    <span className="text-muted-foreground">{v.verdict}</span>
                  </div>
                ))}
              </div>
            </div>
            <p className="text-xs text-muted-foreground">
              Exemple de lecture : Total 3,60/5 = 58 points cumulés sur 16 critères ;
              sous-totaux familiaux 15/17/13/13 sur 20. Le rapport affiche pour chaque
              critère les <strong>signaux bruts</strong> (entropie, ratios, comptages)
              qui justifient la note — rien n&apos;est caché.
            </p>
          </section>

          <Separator />

          {/* ── Mesuré / non mesuré ── */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <ShieldCheck className="h-4 w-4 text-primary" />
              5. Ce qui est mesuré — et ce qui ne l&apos;est pas
            </h3>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="rounded-lg border bg-emerald-50/50 p-3 dark:bg-emerald-950/20">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" /> Mesuré (signaux textuels)
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                  <li>ratio affirmations-citées, citations orphelines, groupes multi-références</li>
                  <li>entropie de distribution des références, part de la source dominante</li>
                  <li>légendes de figures, hiérarchie des titres, composants requis</li>
                  <li>marqueurs taxonomiques, équilibre des sections, gaps, comparatifs</li>
                  <li>connecteurs, densité de chiffres, prose vs listes</li>
                </ul>
              </div>
              <div className="rounded-lg border bg-red-50/50 p-3 dark:bg-red-950/20">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-red-800 dark:text-red-300">
                  <XCircle className="h-3.5 w-3.5" /> Non mesuré (fond scientifique)
                </p>
                <ul className="mt-1.5 space-y-1 text-xs text-muted-foreground">
                  <li>pertinence et originalité des idées, validité des arguments</li>
                  <li>exactitude factuelle du contenu des sources (vérifiez vos sources)</li>
                  <li>exhaustivité réelle de la littérature du champ</li>
                  <li>style de langue fine, choix théoriques, apport à la discipline</li>
                </ul>
              </div>
            </div>
            <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-muted-foreground dark:border-amber-900 dark:bg-amber-950/20">
              <Lightbulb className="mr-1.5 inline h-3.5 w-3.5 text-amber-500" />
              Un score élevé certifie une <strong>forme conforme</strong>, pas un
              contenu juste. Pour la relecture de fond, enchaînez avec l&apos;Atelier
              Scholia (mode « peer »), la Vérification Citations (validité des
              sources) ou l&apos;Auto-édition 8C (qualité du style).
            </p>
          </section>

          <Separator />

          {/* ── Conseils ── */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <Lightbulb className="h-4 w-4 text-amber-500" />
              6. Améliorer votre revue, famille par famille
            </h3>
            <ul className="space-y-2 text-muted-foreground">
              <li className="flex gap-2">
                <Badge variant="outline" className="h-5 shrink-0 justify-center px-1.5 font-mono">BSC</Badge>
                <span className="text-xs">
                  Citez chaque affirmation factuelle ; regroupez les travaux
                  concurrents dans un même appel ; vérifiez que chaque appel
                  résout dans la bibliographie ; diversifiez les sources au-delà
                  des trois ou quatre canoniques.
                </span>
              </li>
              <li className="flex gap-2">
                <Badge variant="outline" className="h-5 shrink-0 justify-center px-1.5 font-mono">MAR</Badge>
                <span className="text-xs">
                  Un seul style de citation ; légendez et discutez chaque
                  figure/tableau ; hiérarchie de titres continue (#, ##, ###) ;
                  rien ne manque : résumé, introduction, corps, discussion,
                  conclusion, références.
                </span>
              </li>
              <li className="flex gap-2">
                <Badge variant="outline" className="h-5 shrink-0 justify-center px-1.5 font-mono">TSQ</Badge>
                <span className="text-xs">
                  Annoncez votre typologie dès l&apos;introduction (« nous
                  classons en trois familles… ») ; équilibrez le volume des
                  sections ; concluez chaque thème par les lacunes ouvertes et
                  confrontez les travaux entre eux.
                </span>
              </li>
              <li className="flex gap-2">
                <Badge variant="outline" className="h-5 shrink-0 justify-center px-1.5 font-mono">HDQ</Badge>
                <span className="text-xs">
                  Faites écho aux termes du titre dans le corps ; articulez les
                  paragraphes avec des connecteurs ; quantifiez (« 12 % », « 45 ms »)
                  au lieu de « significatif » ; réécrivez les listes en prose.
                </span>
              </li>
            </ul>
          </section>

          <Separator />

          {/* ── FAQ ── */}
          <section className="space-y-2">
            <h3 className="flex items-center gap-1.5 font-semibold">
              <HelpCircle className="h-4 w-4 text-primary" />
              7. Questions fréquentes
            </h3>
            <Accordion type="single" collapsible className="w-full">
              <AccordionItem value="faq-1">
                <AccordionTrigger className="text-xs">
                  Pourquoi l&apos;audit est-il instantané et le score toujours identique ?
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">
                  Le moteur est une <strong>heuristique locale déterministe</strong> :
                  il compte des signaux dans votre texte (aucun modèle IA, aucun
                  réseau). Le même manuscrit donne donc toujours exactement le même
                  rapport — ce qui en fait un <strong>outil de progrès</strong> :
                  corrigez, relancez, comparez.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="faq-2">
                <AccordionTrigger className="text-xs">
                  Le bouton est grisé et le compteur de mots est rouge — pourquoi ?
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">
                  L&apos;audit exige un minimum de <strong>40 mots</strong>. En
                  dessous, le moteur refuse de noter : « dégradation honnête » —
                  mieux vaut pas de note qu&apos;une note trompeuse. Collez un
                  manuscrit complet plutôt qu&apos;un fragment.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="faq-3">
                <AccordionTrigger className="text-xs">
                  Quelle différence avec la Vérification Citations ou Scholia ?
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">
                  La Vérification Citations contrôle la <strong>validité des
                  sources</strong> (existence réelle, correspondance au contenu) ;
                  Scholia « peer » simule une <strong>revue par les pairs</strong>
                  sur le fond. L&apos;Audit Survey (DAS) évalue la
                  <strong> forme du manuscrit</strong> : structure, appareil de
                  citations, artefacts, rédaction. Les trois sont complémentaires.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="faq-4">
                <AccordionTrigger className="text-xs">
                  Puis-je auditer une section seule ou un chapitre inachevé ?
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">
                  Techniquement oui (≥ 40 mots), mais la grille est calibrée pour un
                  <strong> texte complet</strong> : un fragment sera pénalisé par
                  MAR-4 (complétude des composants) et TSQ (organisation). Pour
                  progresser, auditez le chapitre entier à chaque itération.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="faq-5">
                <AccordionTrigger className="text-xs">
                  Mes données sortent-elles de mon appareil ?
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">
                  Non. Le calcul est <strong>100 % local</strong> : aucun envoi du
                  manuscrit vers un service distant, aucune dépendance réseau. Vous
                  pouvez auditer un chapitre confidentiel sans risque.
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="faq-6">
                <AccordionTrigger className="text-xs">
                  D&apos;où vient ce protocole et que mesure-t-il vraiment ?
                </AccordionTrigger>
                <AccordionContent className="text-xs text-muted-foreground">
                  La grille est inspirée du protocole DAS-Eval (Xu et al.,
                  arXiv 2608.18034 — dépôt ZhikaiXu24/DAS : 4 familles × 4 critères,
                  échelle 1–5, moyenne non pondérée). Dans Ma-These, seul le
                  <strong> protocole d&apos;évaluation</strong> est repris, porté par
                  des heuristiques locales ; le générateur DAS n&apos;est pas
                  utilisé.
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </section>
        </div>
      </DialogContent>
    </Dialog>
  );
}
