// ═══════════════════════════════════════════════════════════════
// Noms de fichiers sûrs pour l'étagère d'artefacts (candidat P4,
// trace AO DEERFLOW-ANALYSIS-20261210).
//
// Module PUR (aucune dépendance serveur) : utilisable côté client
// (téléchargement Blob) comme côté serveur (lib étagère).
//
// Pattern adapté du prototype DeerFlow (« étagère outputs/ par thread
// avec safePath : path.resolve + startsWith root = anti-traversée ») :
// ici la persistance est PRISMA (verdict trace AO : JSON disque <
// Prisma), la seule surface « fichier » est le NOM de téléchargement.
// safeFilename garantit un nom plat, sans traversée (« .. » impossible),
// sans séparateurs, sans caractères de contrôle ni injection d'en-tête.
// ═══════════════════════════════════════════════════════════════

const MAX_BASE_CHARS = 80;
const FALLBACK_BASE = "artefact";

/**
 * Construit un nom de fichier plat et sûr depuis un titre libre :
 * - NFD + suppression des diacritiques, minuscules ;
 * - tout caractère hors [a-z0-9._-] devient « - » (séparateurs de
 *   chemins, espaces, guillemets, CR/LF — anti injection) ;
 * - « .. » impossibles (collés puis pointes d'extrémité retirées) ;
 * - base plafonnée à 80 caractères, repli « artefact » si vide ;
 * - extension nettoyée hors [a-zA-Z0-9], repli « md ».
 */
export function safeFilename(rawTitle: string, ext: string = "md"): string {
  const cleanExt = ext.replace(/[^a-zA-Z0-9]/g, "").toLowerCase() || "md";
  const base = rawTitle
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, "-")
    .replace(/\.{2,}/g, ".")
    .replace(/-{2,}/g, "-")
    .replace(/^[._-]+/, "")
    .slice(0, MAX_BASE_CHARS)
    .replace(/[._-]+$/, "");
  return `${base.length > 0 ? base : FALLBACK_BASE}.${cleanExt}`;
}
