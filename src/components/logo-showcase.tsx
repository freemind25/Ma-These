"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Sun, Moon, Check, X } from "lucide-react";

/* ------------------------------------------------------------------ */
/* Données de la charte (source : public/brand/GUIDELINE-LOGO.md)      */
/* ------------------------------------------------------------------ */

const PALETTE = [
  { role: "Marine — encre, wordmark « Ma », mono", hex: "#1C2267" },
  { role: "Violet — corps du dégradé", hex: "#6D3FC4" },
  { role: "Corail — transition chaude", hex: "#F0526E" },
  { role: "Orange — signature lumineuse", hex: "#F99B4E" },
  { role: "Tagline — texte secondaire", hex: "#5B5B72" },
];

const PALETTE_V3 = [
  { role: "Orange — signature chaude", hex: "#FF6B35" },
  { role: "Pêche — transition douce", hex: "#F7C59F" },
  { role: "Crème — fonds tuile/reversed", hex: "#F0EFD2" },
  { role: "Bleu nuit — encre, wordmark « Ma », mono", hex: "#014378" },
  { role: "Bleu — corps du dégradé, tagline", hex: "#1A659D" },
];

const FILES_V3 = [
  { file: "symbol-color-v3.svg", usage: "Défaut v3 — dégradé bleu nuit→bleu→orange→pêche", img: "/logos/symbol-color-v3.svg", dark: false },
  { file: "symbol-mono-v3.svg", usage: "Une couleur (#014378) — impression, gravure", img: "/logos/symbol-mono-v3.svg", dark: false },
  { file: "symbol-reversed-v3.svg", usage: "Fond sombre — crème, trous réels", img: "/logos/symbol-reversed-v3.svg", dark: true },
  { file: "symbol-color-small-v3.svg", usage: "< 48 px — détails agrandis, 2 lignes de doc", img: "/logos/symbol-color-small-v3.svg", dark: false },
  { file: "lockup-v3.svg", usage: "Horizontal + tagline + crédit « Designed by M.SADI »", img: "/logos/lockup-v3.svg", dark: false },
  { file: "lockup-on-dark-v3.svg", usage: "Lockup sombre + crédit (pêche)", img: "/logos/lockup-on-dark-v3.svg", dark: true },
  { file: "tile-v3.svg", usage: "Icône app — tuile crème r=58/256 + symbole 74 %", img: "/logos/tile-v3.svg", dark: false },
];

const FILES = [
  { file: "symbol-color.svg", usage: "Défaut — dégradé marine→violet→corail→orange", img: "/logos/symbol-color.svg", dark: false },
  { file: "symbol-mono.svg", usage: "Une couleur (#1C2267) — impression, gravure", img: "/logos/symbol-mono.svg", dark: false },
  { file: "symbol-reversed.svg", usage: "Fond sombre — blanc, trous réels", img: "/logos/symbol-reversed.svg", dark: true },
  { file: "symbol-color-small.svg", usage: "< 48 px — détails agrandis, 2 lignes de doc", img: "/logos/symbol-color-small.svg", dark: false },
  { file: "lockup.svg", usage: "Horizontal — symbole + « MaThèse » + tagline", img: "/logos/lockup.svg", dark: false },
  { file: "lockup-on-dark.svg", usage: "Lockup sur fond sombre — wordmark blanc", img: "/logos/lockup-on-dark.svg", dark: true },
  { file: "tile.svg", usage: "Icône app — tuile blanche r=58/256 + symbole 74 %", img: "/logos/tile.svg", dark: false },
];

const LADDER = [256, 128, 64, 48, 32, 24, 16];

const RULES_OK = [
  "Un seul path, fill-rule evenodd — trous réels, reproductible 1 couleur",
  "Dégradé linéaire userSpace 28,80 → 228,230 (jamais radial)",
  "Clairage = largeur d'un fût (48/256) sur les 4 côtés",
  "Symbole ≥ 16 px ; lockup ≥ 120 px ; < 48 px → symbol-color-small",
  "La pointe de plume déborde la ligne de base (signature) — ne pas recadrer",
];

const RULES_KO = [
  "Étirer, rotater, ajouter une ombre portée ou un contour",
  "Recolorer hors palette",
  "Reconstruire le wordmark avec une police live (contours vectorisés)",
  "Fond coloré derrière symbol-color sans contraste vérifié",
];

/* ------------------------------------------------------------------ */
/* Composant                                                           */
/* ------------------------------------------------------------------ */

export function LogoShowcase() {
  const [dark, setDark] = useState(false);

  const bg = dark ? "bg-[#0B0B14] text-zinc-100" : "bg-white text-zinc-900";
  const cardBg = dark ? "bg-white/[0.04] border-white/10" : "bg-zinc-50 border-zinc-200";
  const sub = dark ? "text-zinc-400" : "text-zinc-500";

  const heroSymbol = dark ? "/logos/symbol-reversed-v3.svg" : "/logos/symbol-color-v3.svg";
  const heroLockup = dark ? "/logos/lockup-on-dark-v3.svg" : "/logos/lockup-v3.svg";

  return (
    <div className={`${bg} min-h-screen flex flex-col transition-colors duration-300`}>
      {/* Barre supérieure */}
      <header className="sticky top-0 z-20 backdrop-blur-md bg-inherit/80 border-b border-inherit">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <img src="/logos/symbol-color-v3.svg" alt="Symbole Ma Thèse" className="h-7 w-7 shrink-0" />
            <span className="font-semibold tracking-tight truncate">
              Ma Thèse <span className="opacity-50 font-normal">— planche de logos</span>
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <span className="hidden sm:inline text-xs opacity-60">v1.10.21 · charte v2</span>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setDark((d) => !d)}
              aria-label="Basculer clair/sombre"
              className={dark ? "border-white/25 bg-white/10 text-zinc-100 hover:bg-white/20 hover:text-white" : ""}
            >
              {dark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              <span className="ml-1.5 hidden sm:inline">{dark ? "Clair" : "Sombre"}</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="flex-1 mx-auto w-full max-w-6xl px-4 sm:px-6 py-10 space-y-14">

        {/* HERO */}
        <section className="text-center space-y-8">
          <img
            src={heroSymbol}
            alt="Symbole Ma Thèse — M formé de deux feuillets et d'une plume"
            className="mx-auto h-44 w-44 sm:h-56 sm:w-56 drop-shadow-none"
          />
          <div className="space-y-3">
            <h1 className="text-3xl sm:text-4xl font-bold tracking-tight">
              Le logo <span className="bg-gradient-to-r from-[#1C2267] via-[#6D3FC4] via-[#F0526E] to-[#F99B4E] bg-clip-text text-transparent">Ma&nbsp;Thèse</span>
            </h1>
            <p className={`max-w-2xl mx-auto text-sm sm:text-base ${sub}`}>
              Un « M » construit comme un livre ouvert : deux feuillets de manuscrit à gauche,
              une plume centrale qui écrit — « De l&apos;idée à l&apos;impact, nous écrivons l&apos;excellence ».
            </p>
          </div>
          <img
            src={heroLockup}
            alt={dark ? "Lockup MaThèse version sombre" : "Lockup MaThèse"}
            className={`mx-auto rounded-2xl ${dark ? "" : "hidden"} h-auto w-full max-w-xl`}
          />
          {!dark && (
            <img src="/logos/lockup.svg" alt="Lockup MaThèse" className="mx-auto h-auto w-full max-w-xl" />
          )}
        </section>

        {/* ESSAI V3 — PALETTE ORANGE & BLEU + CRÉDIT */}
        <section className="space-y-6">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h2 className="text-xl font-semibold tracking-tight">Essai v3 — palette « Orange &amp; Bleu »</h2>
              <span className="rounded-full bg-emerald-500/10 text-emerald-600 text-xs font-medium px-3 py-1 border border-emerald-500/30">✓ adoptée — charte officielle</span>
            </div>
            <p className={`mt-1 text-sm ${sub}`}>
              Géométrie inchangée (équité conservée) · palette extraite de votre image : #FF6B35 · #F7C59F · #F0EFD2 · #014378 · #1A659D · crédit <strong>« Designed by M.SADI »</strong> vectorisé sous la tagline.
            </p>
          </div>

          {/* Comparaison v2 vs v3 */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <p className={`text-xs font-semibold uppercase tracking-wide mb-3 ${sub}`}>v2 — actuelle (marine → violet → corail → orange)</p>
              <div className="rounded-lg bg-white border border-zinc-100 flex items-center justify-center h-52">
                <img src="/logos/symbol-color.svg" alt="Symbole v2" className="h-40 w-40" />
              </div>
            </div>
            <div className="rounded-xl border-2 border-[#FF6B35]/50 p-4 shadow-sm">
              <p className="text-xs font-semibold uppercase tracking-wide mb-3 text-[#014378]">v3 — proposition (bleu nuit → bleu → orange → pêche)</p>
              <div className="rounded-lg bg-white border border-zinc-100 flex items-center justify-center h-52">
                <img src="/logos/symbol-color-v3.svg" alt="Symbole v3" className="h-40 w-40" />
              </div>
            </div>
          </div>

          {/* Lockup v3 avec crédit */}
          <div className="rounded-xl border-2 border-[#FF6B35]/50 p-4 space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#014378]">Lockup v3 avec crédit « Designed by M.SADI »</p>
            <div className="rounded-lg bg-white border border-zinc-100 flex items-center justify-center py-8 px-4">
              <img src="/logos/lockup-v3.svg" alt="Lockup v3 avec crédit" className="w-full max-w-2xl h-auto" />
            </div>
            <div className="rounded-lg bg-[#0B0B14] flex items-center justify-center py-8 px-4">
              <img src="/logos/lockup-on-dark-v3.svg" alt="Lockup sombre v3 avec crédit" className="w-full max-w-2xl h-auto" />
            </div>
            <p className={`text-xs ${sub}`}>Crédit vectorisé (DejaVu Sans, contours réels — pas de police live), taille ≈ 11 px sous la tagline, couleur encre (#014378) sur clair / pêche (#F7C59F) sur sombre.</p>
          </div>

          {/* Fichiers v3 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FILES_V3.map((f) => (
              <div key={f.file} className={`rounded-xl border p-4 flex flex-col gap-3 ${cardBg}`}>
                <div className={`h-36 rounded-lg flex items-center justify-center overflow-hidden ${f.dark ? "bg-[#0B0B14]" : "bg-white border border-zinc-100"}`}>
                  <img src={f.img} alt={f.file} className="max-h-28 max-w-[85%] object-contain" />
                </div>
                <div className="space-y-1">
                  <code className="text-xs font-semibold">{f.file}</code>
                  <p className={`text-xs leading-relaxed ${sub}`}>{f.usage}</p>
                </div>
              </div>
            ))}
          </div>

          {/* Échelle v3 */}
          <div className={`rounded-xl border p-6 ${cardBg}`}>
            <p className={`text-xs font-semibold uppercase tracking-wide mb-4 ${sub}`}>Échelle v3 — tuile crème &amp; symbole (rendus exacts)</p>
            <div className="flex items-end justify-center gap-6 sm:gap-10 flex-wrap">
              {LADDER.map((s) => (
                <div key={`t3-${s}`} className="flex flex-col items-center gap-2">
                  <img src={`/logos/sizes-v3/tile-${s}.png`} width={s} height={s} alt={`Tuile v3 ${s} px`} style={{ width: s, height: s }} />
                  <span className={`text-[11px] font-mono ${sub}`}>{s} px</span>
                </div>
              ))}
            </div>
            <div className={`my-6 border-t ${dark ? "border-white/10" : "border-zinc-200"}`} />
            <div className="flex items-end justify-center gap-6 sm:gap-10 flex-wrap">
              {LADDER.map((s) => (
                <div key={`s3-${s}`} className="flex flex-col items-center gap-2">
                  <img src={`/logos/sizes-v3/symbol-${s}.png`} width={s} height={s} alt={`Symbole v3 ${s} px`} style={{ width: s, height: s }} />
                  <span className={`text-[11px] font-mono ${sub}`}>{s} px</span>
                </div>
              ))}
            </div>
          </div>

          {/* Palette v3 */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {PALETTE_V3.map((c) => (
              <div key={c.hex} className={`rounded-xl border overflow-hidden ${cardBg}`}>
                <div className="h-16" style={{ backgroundColor: c.hex }} />
                <div className="p-3 space-y-0.5">
                  <code className="text-xs font-semibold">{c.hex}</code>
                  <p className={`text-[11px] leading-snug ${sub}`}>{c.role}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* LES 7 FICHIERS */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Historique — les 7 fichiers de la charte v2 (remplacés)</h2>
            <p className={`mt-1 text-sm ${sub}`}>Chaque variante a un usage précis — master vectoriel unique : <code className="text-xs">symbol-color.svg</code>.</p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {FILES.map((f) => (
              <div key={f.file} className={`rounded-xl border p-4 flex flex-col gap-3 ${cardBg}`}>
                <div className={`h-36 rounded-lg flex items-center justify-center overflow-hidden ${f.dark ? "bg-[#0B0B14]" : "bg-white border border-zinc-100"}`}>
                  <img src={f.img} alt={f.file} className="max-h-28 max-w-[85%] object-contain" />
                </div>
                <div className="space-y-1">
                  <code className="text-xs font-semibold">{f.file}</code>
                  <p className={`text-xs leading-relaxed ${sub}`}>{f.usage}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ÉCHELLE DE TAILLES */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Échelle réelle — du bureau au favicon</h2>
            <p className={`mt-1 text-sm ${sub}`}>Rendus PNG exacts (cairosvg). Sous 48 px, le symbole small remplace le dégradé si besoin.</p>
          </div>
          <div className={`rounded-xl border p-6 ${cardBg}`}>
            <div className="flex items-end justify-center gap-6 sm:gap-10 flex-wrap">
              {LADDER.map((s) => (
                <div key={s} className="flex flex-col items-center gap-2">
                  <img src={`/logos/sizes/tile-${s}.png`} width={s} height={s} alt={`Tuile ${s} px`} style={{ width: s, height: s }} />
                  <span className={`text-[11px] font-mono ${sub}`}>{s} px</span>
                </div>
              ))}
            </div>
            <div className={`my-6 border-t ${dark ? "border-white/10" : "border-zinc-200"}`} />
            <div className="flex items-end justify-center gap-6 sm:gap-10 flex-wrap">
              {LADDER.map((s) => (
                <div key={s} className="flex flex-col items-center gap-2">
                  <img src={`/logos/sizes/symbol-${s}.png`} width={s} height={s} alt={`Symbole ${s} px`} style={{ width: s, height: s }} />
                  <span className={`text-[11px] font-mono ${sub}`}>{s} px</span>
                </div>
              ))}
            </div>
            <p className={`mt-5 text-center text-xs ${sub}`}>
              Tuile d&apos;app (rangée 1) · symbole nu (rangée 2) — test de lisibilité 16 px validé.
            </p>
          </div>
        </section>

        {/* EN CONTEXTE */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">En contexte</h2>
            <p className={`mt-1 text-sm ${sub}`}>Simulations : onglet navigateur, icône de bureau, barre des tâches, en-tête d&apos;application.</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

            {/* Onglet navigateur */}
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <p className={`text-xs font-semibold uppercase tracking-wide mb-3 ${sub}`}>Onglet navigateur · favicon 16 px</p>
              <div className="rounded-lg bg-white border border-zinc-200 shadow-sm">
                <div className="flex items-center gap-2 px-3 py-2 border-b border-zinc-100">
                  <img src="/logos/sizes/tile-16.png" width={16} height={16} alt="favicon" className="rounded-sm" />
                  <span className="text-xs text-zinc-700 truncate">Ma Thèse — Assistant de thèse</span>
                  <span className="ml-auto text-zinc-400 text-xs">✕</span>
                </div>
                <div className="flex items-center gap-2 px-3 py-2 opacity-60">
                  <img src="/logos/sizes/tile-16.png" width={16} height={16} alt="favicon 2" className="rounded-sm" />
                  <span className="text-xs text-zinc-500 truncate">FICHE_SYNTHESE.md — Ma Thèse</span>
                </div>
              </div>
            </div>

            {/* Bureau */}
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <p className={`text-xs font-semibold uppercase tracking-wide mb-3 ${sub}`}>Icône de bureau · 48 px</p>
              <div className="rounded-lg h-[116px] flex items-center justify-center bg-gradient-to-br from-[#141428] via-[#1C2267]/80 to-[#6D3FC4]/60">
                <div className="flex flex-col items-center gap-1.5">
                  <img src="/logos/sizes/tile-48.png" width={48} height={48} alt="icône bureau" className="rounded-lg" />
                  <span className="text-[11px] text-white/90">Ma Thèse</span>
                </div>
              </div>
            </div>

            {/* Barre des tâches */}
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <p className={`text-xs font-semibold uppercase tracking-wide mb-3 ${sub}`}>Barre des tâches · 24 px</p>
              <div className="rounded-lg bg-[#101018] border border-black/40 px-3 py-2 flex items-center gap-3 w-fit mx-auto">
                <img src="/logos/sizes/symbol-24.png" width={24} height={24} alt="icône inactive" className="opacity-40 grayscale" />
                <span className="w-8 h-8 -my-1 rounded-md bg-white/10 flex items-center justify-center ring-1 ring-white/20">
                  <img src="/logos/sizes/tile-24.png" width={22} height={22} alt="icône active" className="rounded" />
                </span>
                <img src="/logos/sizes/symbol-24.png" width={24} height={24} alt="icône inactive 2" className="opacity-40 grayscale" />
              </div>
            </div>

            {/* En-tête app */}
            <div className={`rounded-xl border p-4 ${cardBg}`}>
              <p className={`text-xs font-semibold uppercase tracking-wide mb-3 ${sub}`}>En-tête d&apos;application · lockup 120 px min</p>
              <div className="rounded-lg bg-white border border-zinc-200 px-4 py-3 flex items-center gap-3">
                <img src="/logos/symbol-color-v3.svg" alt="symbole" className="h-8 w-8" />
                <span className="text-lg font-bold text-[#014378]">Ma<span className="bg-gradient-to-r from-[#1A659D] to-[#FF6B35] bg-clip-text text-transparent">Thèse</span></span>
                <span className="ml-auto text-[10px] text-zinc-400 hidden sm:inline">1.10.21</span>
              </div>
            </div>
          </div>
        </section>

        {/* PALETTE v2 */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Palette v2 (historique)</h2>
            <p className={`mt-1 text-sm ${sub}`}>Équité de la marque conservée — aucun hors-palette autorisé.</p>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
            {PALETTE.map((c) => (
              <div key={c.hex} className={`rounded-xl border overflow-hidden ${cardBg}`}>
                <div className="h-16" style={{ backgroundColor: c.hex }} />
                <div className="p-3 space-y-0.5">
                  <code className="text-xs font-semibold">{c.hex}</code>
                  <p className={`text-[11px] leading-snug ${sub}`}>{c.role}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* RÈGLES */}
        <section className="space-y-5">
          <div>
            <h2 className="text-xl font-semibold tracking-tight">Règles d&apos;usage</h2>
            <p className={`mt-1 text-sm ${sub}`}>Extraites de <code className="text-xs">public/brand/GUIDELINE-LOGO.md</code> (charte v2).</p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className={`rounded-xl border p-5 space-y-3 ${cardBg}`}>
              <p className="text-sm font-semibold text-emerald-600 dark:text-emerald-400">À respecter</p>
              {RULES_OK.map((r) => (
                <div key={r} className="flex items-start gap-2.5">
                  <Check className="h-4 w-4 mt-0.5 text-emerald-500 shrink-0" />
                  <span className="text-xs leading-relaxed">{r}</span>
                </div>
              ))}
            </div>
            <div className={`rounded-xl border p-5 space-y-3 ${cardBg}`}>
              <p className="text-sm font-semibold text-red-600 dark:text-red-400">Interdits</p>
              {RULES_KO.map((r) => (
                <div key={r} className="flex items-start gap-2.5">
                  <X className="h-4 w-4 mt-0.5 text-red-500 shrink-0" />
                  <span className="text-xs leading-relaxed">{r}</span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* NOTE MÉTHODO */}
        <section className={`rounded-xl border p-5 ${cardBg}`}>
          <p className="text-sm leading-relaxed">
            <strong>Méthodologie appliquée</strong> — skill <em>logo-design</em> (kaankiziltug) : construction géométrique
            SVG (un seul path, trous réels <code className="text-xs">evenodd</code>), tests de taille (16/32 px),
            une couleur, inversé, lisibilité au flou, et équité de la marque existante conservée
            (M + plume + feuillets, palette marine→orange).
          </p>
        </section>
      </main>

      {/* FOOTER collant */}
      <footer className={`mt-auto border-t ${dark ? "border-white/10" : "border-zinc-200"}`}>
        <div className="mx-auto max-w-6xl px-4 sm:px-6 py-4 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2">
            <img src="/logos/symbol-color-v3.svg" alt="" className="h-5 w-5" aria-hidden />
            <span className={sub}>Ma Thèse — charte v3 « Orange &amp; Bleu » adoptée · crédit Designed by M.SADI</span>
          </div>
          <span className={sub}>v1.10.21 · branch fix/c2-ecarts</span>
        </div>
      </footer>
    </div>
  );
}
