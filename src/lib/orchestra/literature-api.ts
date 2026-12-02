// ThesisFrame — Paper Orchestra : recherche bibliographique live
// Port de server/literatureApi.ts : Semantic Scholar Graph API (clé optionnelle)
// avec repli automatique arXiv Atom API, filtrage strict par cutoff (année).

import { makeCitationKey } from './literature-engine';
import { LiteraturePaper } from './types';

function decodeXml(s: string): string {
  return s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Live Semantic Scholar Graph API search (with optional API key) + automatic arXiv Atom API fallback.
 * Strictly filters papers published <= cutoffYear.
 */
export async function searchLiveLiterature(params: {
  query: string;
  cutoffDate?: string;
  limit?: number;
  semanticScholarApiKey?: string;
}): Promise<{ papers: LiteraturePaper[]; sourceUsed: 'semantic_scholar' | 'arxiv' | 'none' }> {
  const { query, cutoffDate = '2026-11', limit = 6, semanticScholarApiKey } = params;
  const cutoffYear = Number(cutoffDate.slice(0, 4)) || 2026;
  const cleanQuery = query.trim().slice(0, 140);
  if (!cleanQuery) return { papers: [], sourceUsed: 'none' };

  // 1. Try Semantic Scholar Graph API
  try {
    const s2Url = `https://api.semanticscholar.org/graph/v1/paper/search?query=${encodeURIComponent(
      cleanQuery
    )}&limit=${Math.min(10, limit + 2)}&fields=paperId,title,authors,venue,year,abstract,citationCount,url`;
    const headers: Record<string, string> = { Accept: 'application/json' };
    if (semanticScholarApiKey?.trim()) {
      headers['x-api-key'] = semanticScholarApiKey.trim();
    }
    const res = await fetch(s2Url, {
      headers,
      signal: AbortSignal.timeout(5500),
    });
    if (res.ok) {
      const json = (await res.json()) as {
        data?: {
          paperId?: string;
          title?: string;
          authors?: { name: string }[];
          venue?: string;
          year?: number;
          abstract?: string;
          citationCount?: number;
          url?: string;
        }[];
      };
      const items = (json.data ?? [])
        .filter(
          (d): d is typeof d & { title: string } =>
            typeof d.title === 'string' &&
            d.title.trim().length > 0 &&
            (!d.year || d.year <= cutoffYear)
        )
        .slice(0, limit)
        .map<LiteraturePaper>((d) => {
          const authors = (d.authors ?? []).map((a) => a.name).filter(Boolean);
          const year = d.year || cutoffYear;
          const title = d.title.trim();
          return {
            citationKey: makeCitationKey(authors, year, title),
            title,
            authors: authors.length > 0 ? authors.slice(0, 5) : ['Unknown Authors'],
            venue: d.venue?.trim() || 'arXiv / Preprint',
            year,
            abstract: (d.abstract || 'No abstract returned by Semantic Scholar.').slice(0, 380),
            citationCount: d.citationCount ?? 0,
            foundInSection: 'Related Work',
            reason: `Retrieved via Semantic Scholar for query "${cleanQuery}"`,
            priority: (d.citationCount ?? 0) >= 80 ? 'P0' : 'P1',
            source: 'semantic_scholar',
            url: d.url || (d.paperId ? `https://www.semanticscholar.org/paper/${d.paperId}` : undefined),
            paperId: d.paperId,
          };
        });
      if (items.length > 0) {
        return { papers: items, sourceUsed: 'semantic_scholar' };
      }
    }
  } catch {
    // Fall through to arXiv API
  }

  // 2. Fallback: arXiv Atom API (free, no key needed, reliable!)
  try {
    const arxivUrl = `https://export.arxiv.org/api/query?search_query=all:${encodeURIComponent(
      cleanQuery
    )}&start=0&max_results=${Math.min(10, limit + 2)}`;
    const res = await fetch(arxivUrl, {
      headers: { 'User-Agent': 'ThesisFramePaperOrchestra/1.0' },
      signal: AbortSignal.timeout(6500),
    });
    if (res.ok) {
      const xml = await res.text();
      const entries = [...xml.matchAll(/<entry>([\s\S]*?)<\/entry>/g)];
      const papers: LiteraturePaper[] = [];
      for (const m of entries) {
        const chunk = m[1];
        const title = decodeXml(chunk.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? '');
        const summary = decodeXml(chunk.match(/<summary>([\s\S]*?)<\/summary>/)?.[1] ?? '');
        const published = chunk.match(/<published>(\d{4})-\d{2}/)?.[1];
        const year = Number(published) || cutoffYear;
        const idUrl = decodeXml(chunk.match(/<id>([\s\S]*?)<\/id>/)?.[1] ?? '');
        const authors = [...chunk.matchAll(/<author>\s*<name>([\s\S]*?)<\/name>/g)].map((a) =>
          decodeXml(a[1])
        );
        if (!title || year > cutoffYear) continue;
        papers.push({
          citationKey: makeCitationKey(authors, year, title),
          title,
          authors: authors.length > 0 ? authors.slice(0, 5) : ['arXiv Authors'],
          venue: 'arXiv preprint',
          year,
          abstract: summary.slice(0, 380),
          citationCount: 0,
          foundInSection: 'Related Work',
          reason: `Retrieved via arXiv API for query "${cleanQuery}"`,
          priority: papers.length < 2 ? 'P0' : 'P1',
          source: 'arxiv',
          url: idUrl || undefined,
        });
        if (papers.length >= limit) break;
      }
      if (papers.length > 0) {
        return { papers, sourceUsed: 'arxiv' };
      }
    }
  } catch {
    // Offline fallback handled cleanly by literatureEngine
  }

  return { papers: [], sourceUsed: 'none' };
}
