# PaperOrchestra Studio — Suite Web & CLI Multi-Agents (Reverse-Engineered)

Application web autonome et CLI inspirés fidèlement de **[google-research/paper-orchestra](https://github.com/google-research/paper-orchestra)** (Song et al., Google Cloud AI Research, arXiv:2604.05018, Apache 2.0) : transforme vos matériaux bruts (`idea.md` + `experimental_log.md` + figures optionnelles) en manuscrit scientifique **LaTeX prêt à soumettre** avec recherche bibliographique, figures vectorielles, scripts Python `matplotlib`, revue par les pairs simulée et évaluation automatisée.

## Architecture des 5 Agents & 4 Autoraters

1. **`OutlineAgent`** (`outline.json`) : génère la structure du manuscrit, les hypothèses d'introduction, les directions de recherche bibliographique (strictement ≤ `research_cutoff`), le plan de tableaux et le `plotting_plan`.
2. **`HybridLiteratureAgent`** (`references.bib` + `citation_map.json`) : recherche hybride en direct **Semantic Scholar Graph API** + **arXiv Atom API** (et repli hors-ligne), classification **P0 (Must-Have)** vs **P1 (Good-To-Have)**.
3. **`PlottingAgent` (workflow PaperBanana)** : génère en parallèle des **diagrammes d'architecture vectoriels SVG** + **graphiques quantitatifs SVG** issus directement des tableaux de `experimental_log.md` (palette compatible daltonisme Okabe-Ito), des **scripts Python `matplotlib` 300 DPI** reproductibles, et exécute une **boucle critique visuelle** (1–3 tours).
4. **`SectionWritingAgent`** (`main.tex`) : rédige l'ensemble des sections dans l'un des **5 templates de conférence** (**CVPR 2025**, **ICLR 2025**, **NeurIPS 2025**, **IEEE Transactions**, **ACL 2025**) avec tableaux `booktabs`, équations, `\cref{}` et contrôle double-aveugle.
5. **`ContentRefinementAgent` & Autoraters** :
   - **`AgentReview` (ensemble de 3 reviewers + Meta-Review)** sur les 9 axes officiels (`Originality`, `Quality`, `Clarity`, `Significance`, `Soundness`, `Presentation`, `Contribution`, `Overall / 10`, `Confidence / 5`, `Accept/Reject`).
   - **Audit Formatage & Mise en page** (légendes tableaux au-dessus/en dessous selon la conférence, `\linewidth`, budget pages, anonymisation double-aveugle).
   - **Évaluateur Citation F1 (`P0/P1`)** + **Traçabilité Numérique** (`experimental_log.md` ↔ `main.tex`).
   - **Comparateur Côte-à-Côte (`SxS`)** entre le brouillon initial `v0` et la version raffinée `vN`.

## Exports en 1 Clic

- **Bundle Overleaf complet (`.zip`)** : `main.tex`, `references.bib`, `figures/*.svg`, `figures/plot_scripts/*.py`, `outline.json`, `citation_map.json`, `agent_review_report.json`, `README_OVERLEAF.md`.
- **Word (`.docx`)** OOXML natif, **LaTeX (`.tex`)**, **BibTeX (`.bib`)** et **Markdown (`.md`)**.

## Démarrage rapide

```bash
npm install
npm run dev              # Studio Web sur http://localhost:5175 (Mode Local 0 € ou BYOK LLM)
npm run test:orchestra   # Suite de tests complète (5 agents, 5 templates, Overleaf ZIP, DOCX, arXiv/S2)
npm run orchestrate -- --template cvpr2025 --use_plotting true
```
