// ThesisFrame — Paper Orchestra : kits de démonstration (idea.md + experimental_log.md)
// (port 1:1 de docs/source-mirror/paper-orchestra/src/data/orchestraSamples.ts).

import { OrchestraSampleKit } from './types';

export const ORCHESTRA_SAMPLE_KITS: OrchestraSampleKit[] = [
  {
    id: 'cvpr-tsam',
    label: 'CVPR 2025 · TSAM (Ref-AVS)',
    venue: 'cvpr2025',
    language: 'en',
    badge: 'Exemple officiel CVPR',
    ideaMd: `# TSAM: Temporal SAM Augmented with Multimodal Prompts for Referring Audio-Visual Segmentation

## Problem Statement
The Segment Anything Model (SAM) has established a strong baseline for static image segmentation; however, it is structurally ill-equipped for Referring Audio-Visual Segmentation (Ref-AVS). Current vision foundation models suffer from two critical limitations in dynamic audio-visual scenes:
1. **Lack of Temporal Awareness:** SAM processes inputs as isolated static frames, failing to capture temporal consistency and object permanence across video sequences.
2. **Reliance on Explicit Interaction:** SAM depends on manual user prompts (points, bounding boxes, or masks) to identify target objects, lacking native capability to interpret implicit multimodal prompts combining sound and natural language.

## Core Hypothesis
We hypothesize that the frozen pre-trained visual knowledge of SAM can be adapted to dynamic audio-visual video understanding without full backbone retraining by introducing two lightweight modules: (i) a parallel **temporal modeling branch** with cached frame memory, and (ii) **automated data-driven multimodal prompting** that projects aligned audio-text representations into sparse query prompts and dense spatial mask prompts natively understood by SAM's decoder.

## Proposed Methodology
We propose **TSAM**, a parameter-efficient architecture wrapping a frozen SAM ViT-B image encoder:
1. **Temporal Modeling Branch (Context Injection):** A 4-block parallel temporal adapter receives current frame features alongside a cached rolling summary of past frames, fusing historical visual states with aligned audio-text embeddings to preserve object permanence.
2. **Sparse Multimodal Prompting Module:** Computes cross-modal relevance between the referring text expression and audio spectrogram tokens to select the top $k=5$ salient audio-semantic cues, projected into SAM's 256-dim sparse prompt space (replacing manual clicks).
3. **Dense Spatial Prompting Module:** Applies cross-attention between visual feature maps and fused audio-text embeddings to synthesize a dense spatial prior map acting as a coarse mask prompt for SAM's mask decoder.

## Expected Contributions
- **Architectural Novelty:** Extending frozen static foundation models (SAM) into temporal audio-visual domains while training less than 12% additional parameters.
- **Latent Multimodal Prompting:** Translating audio and text cues mathematically into geometric sparse/dense prompts compatible with SAM's pre-trained mask decoder.
- **State-of-the-Art Performance:** Achieving substantial gains on Seen (+4.21 J) and Unseen (+5.04 J) splits of the Ref-AVS benchmark.`,
    experimentalLogMd: `## 1. Experimental Setup
- **Dataset:** Ref-AVS benchmark containing 20,000 referring text expressions and pixel-level segmentation masks across 4,000 10-second videos (51 object categories including musical instruments, animals, machines, humans, and static inaudible distractors).
- **Splits:** Train = 2,908 videos; Validation = 276 videos; Test = 818 videos subdivided into Seen (292), Unseen (269), and Null (257 empty-mask expressions).
- **Metrics:** Jaccard Index (J %) and F-score (F) on Seen and Unseen subsets; Null false-positive ratio S (lower is better).
- **Implementation Details:** Frozen SAM ViT-B backbone ($N=12$, $d_{emb}=256$), $M=4$ temporal adapter blocks, $k=5$ sparse audio queries, AdamW optimizer, initial learning rate $1\\times 10^{-4}$, batch size 1, trained for 15 epochs on 8 GPUs.

## 2. Main Quantitative Results

**Table 1: Performance comparison on the Ref-AVS benchmark**

| Method | Task | Backbone | Seen J (%) | Seen F | Unseen J (%) | Unseen F | Null S (↓) |
| :--- | :--- | :--- | :---: | :---: | :---: | :---: | :---: |
| AVSBench | AVS+Text | PVT-v2 | 23.20 | 0.511 | 32.36 | 0.547 | 0.208 |
| AVSegFormer | AVS+Text | PVT-v2 | 33.47 | 0.470 | 36.05 | 0.501 | 0.171 |
| GAVS | AVS+Text | SAM | 28.93 | 0.498 | 29.82 | 0.497 | 0.190 |
| ReferFormer | Ref-VOS+Audio | V-Swin | 31.31 | 0.501 | 30.40 | 0.488 | 0.176 |
| SAMA | AVS+Text | SAM | 39.22 | 0.562 | 47.50 | 0.566 | 0.130 |
| EEMC | Ref-AVS | Mask2Former | 34.20 | 0.513 | 49.54 | 0.648 | 0.007 |
| **TSAM (Ours)** | Ref-AVS | SAM | **43.43** | **0.568** | **54.58** | **0.664** | 0.017 |

## 3. Ablation Study

**Table 2: Component ablation of TSAM on Ref-AVS test splits**

| Variant | Seen J (%) | Seen F | Unseen J (%) | Unseen F | Trainable Params (M) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| Frozen SAM + Linear Fusion | 32.15 | 0.489 | 38.40 | 0.531 | 4.2 |
| + Temporal Branch (M=4) | 38.64 | 0.534 | 46.92 | 0.605 | 7.8 |
| + Sparse Audio Prompts (k=5) | 41.18 | 0.551 | 51.30 | 0.641 | 9.6 |
| **+ Dense Spatial Prompts (Full TSAM)** | **43.43** | **0.568** | **54.58** | **0.664** | 11.4 |

## 4. Observed Failure Cases & Limitations
- On the Null subset, TSAM reaches S = 0.017, slightly higher than EEMC (0.007), occasionally producing faint masks when overlapping background speech correlates with visual motion.
- Processing very long videos (>60s) increases memory bank drift when scenes undergo abrupt camera cuts.`,
  },
  {
    id: 'iclr-dynakv',
    label: 'ICLR 2025 · DynaKV (Long-Context LLM)',
    venue: 'iclr2025',
    language: 'en',
    badge: 'ICLR Efficiency',
    ideaMd: `# DynaKV: Layer-Adaptive Budget Allocation for Lossless Long-Context KV Cache Compression

## Problem Statement
Long-context Large Language Models (128K–1M tokens) face a severe memory-bandwidth bottleneck during autoregressive decoding due to the linear growth of the Key-Value (KV) cache. Existing eviction heuristics such as StreamingLLM, H2O, and SnapKV allocate uniform cache budgets across all transformer layers, ignoring empirical evidence that attention entropy and retrieval heads vary dramatically by layer depth.

## Core Hypothesis
Attention concentration follows a structured layer-wise hierarchy: early layers preserve local syntactic anchors, middle retrieval layers concentrate mass on sparse needle tokens, and deep semantic layers integrate compressed summaries. Dynamically allocating layer KV budgets inversely proportional to layer attention entropy—combined with low-rank residual folding for evicted keys—preserves >99% full-cache reasoning accuracy at 15% memory footprint.

## Proposed Methodology
We introduce **DynaKV**, a training-free drop-in KV cache manager for Transformer decoders:
1. **Online Entropy Profiling:** Computes normalized Shannon entropy of query-key attention distributions during the prefill window to assign adaptive per-layer retention budgets $B_l$ subject to a global compression target $\\rho$.
2. **Anchor-Preserving Heavy-Hitter Scoring:** Protects sink tokens, local window tokens, and multi-head consensus heavy hitters using exponentially decayed cumulative attention scores.
3. **Residual Key Folding:** Rather than discarding evicted tokens entirely, low-attention keys within each semantic block are folded into a single weighted summary slot to preserve global norm calibration.

## Expected Contributions
- **Empirical Characterization:** Quantitative layer-wise attention entropy taxonomy across Llama-3-8B, Mistral-7B, and Qwen2.5-14B up to 128K tokens.
- **Training-Free Algorithm:** Zero fine-tuning overhead with O(1) per-step metadata cost and seamless FlashAttention-2 compatibility.
- **Strong Accuracy-Throughput Pareto Frontier:** +4.8 points on LongBench over SnapKV at 15% KV budget and 3.4x decoding throughput speedup.`,
    experimentalLogMd: `## 1. Experimental Setup
- **Benchmarks:** LongBench (16 datasets across single-doc QA, multi-doc QA, summarization, code) and RULER (4K to 128K synthetic needle-in-a-haystack and multi-hop tracing).
- **Backbones:** Llama-3.1-8B-Instruct and Qwen2.5-14B-Instruct evaluated at 15% KV cache budget ($\\rho=0.15$) on 4× NVIDIA A100-80GB GPUs.
- **Baselines:** Full KV Cache (oracle), StreamingLLM, H2O, PyramidKV, and SnapKV.

## 2. Main Quantitative Results

**Table 1: LongBench & RULER accuracy at 15% KV budget (Llama-3.1-8B-Instruct)**

| Method | KV Budget (%) | LongBench Avg | RULER 32K | RULER 128K | Throughput (tok/s) | Peak VRAM (GB) |
| :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Full KV Cache | 100.0 | 49.6 | 93.4 | 86.2 | 18.4 | 64.2 |
| StreamingLLM | 15.0 | 36.8 | 41.2 | 29.5 | 66.1 | 19.4 |
| H2O | 15.0 | 42.1 | 68.5 | 54.0 | 57.3 | 20.8 |
| SnapKV | 15.0 | 44.5 | 82.9 | 71.4 | 61.8 | 20.1 |
| PyramidKV | 15.0 | 45.9 | 85.1 | 74.8 | 60.4 | 20.3 |
| **DynaKV (Ours)** | 15.0 | **49.3** | **92.1** | **84.6** | **62.5** | **19.8** |

## 3. Budget Scaling Ablation

**Table 2: Accuracy degradation across KV compression ratios on LongBench**

| KV Budget (%) | SnapKV | PyramidKV | DynaKV (Ours) | Speedup vs Full |
| :---: | :---: | :---: | :---: | :---: |
| 5 | 38.2 | 40.4 | 45.1 | 4.8x |
| 10 | 42.1 | 43.9 | 47.9 | 3.9x |
| 15 | 44.5 | 45.9 | 49.3 | 3.4x |
| 25 | 47.4 | 48.0 | 49.5 | 2.6x |
| 50 | 49.1 | 49.2 | 49.6 | 1.7x |

## 4. Limitations & Reproducibility
- Entropy profiling assumes prompt length >= 1,024 tokens; on ultra-short chats (<512 tokens), uniform caching is used automatically.
- All seeds, quantization flags (bf16), and FlashAttention-2 kernels are fixed for deterministic reproduction.`,
  },
  {
    id: 'acl-medrag-fr',
    label: 'ACL 2025 · MedRAG-Verify (FR)',
    venue: 'acl2025',
    language: 'fr',
    badge: 'Manuscrit Français',
    ideaMd: `# MedRAG-Verify : Génération Augmentée par Récupération Vérifiée par Graphes de Citations pour la Synthèse Clinique

## Problématique
Les grands modèles de langage (LLM) déployés en aide à la synthèse de littérature biomédicale produisent encore entre 14 % et 26 % d'affirmations non étayées ou d'hallucinations de dosage. Les pipelines RAG classiques récupèrent des passages isolés sans vérifier la cohérence hiérarchique des niveaux de preuve (méta-analyses vs études observationnelles) ni la validité des citations croisées.

## Hypothèse Centrale
En couplant une récupération hybride dense-lexicale à un **graphe de vérification des citations (Evidence Citation Graph)** et un module de décodage contraint par entailment (NLI), il est possible de diviser par trois le taux d'hallucinations cliniques tout en améliorant la couverture des recommandations prioritaires (P0).

## Méthodologie Proposée
Nous introduisons **MedRAG-Verify**, une architecture en trois étapes :
1. **Indexation Stratifiée par Niveau de Preuve :** Pondération explicite des revues systématiques, essais contrôlés randomisés (ECR) et cohortes rétrospectives avant la fusion RRF.
2. **Graphe de Cohérence Inter-Études :** Construction d'un graphe orienté identifiant les confirmations, réplications et contradictions entre articles récupérés afin d'alerter le générateur sur les résultats divergents.
3. **Vérification Phrase-par-Phrase (NLI Claim Grounding) :** Chaque phrase générée contenant une métrique clinique est vérifiée contre les passages sources ; toute affirmation non supportée est réécrite ou signalée automatiquement.

## Contributions Attendues
- **Protocole de Vérification Explicite :** Réduction de 68 % des affirmations cliniques non étayées sur 480 questions d'oncologie et de cardiologie.
- **Indicateur Citation-F1 Pondéré (P0/P1) :** Évaluation distincte des références indispensables (essais pivots) vs secondaires.
- **Conformité Éthique & Traçabilité :** Chaque chiffre du résumé est lié de manière auditable à sa source PubMed/DOI.`,
    experimentalLogMd: `## 1. Protocole Expérimental
- **Corpus d'évaluation :** 480 requêtes cliniques multi-documents issues de revues Cochrane et essais PubMed (oncologie, cardiologie, endocrinologie), annotées par 3 praticiens hospitaliers (kappa de Cohen = 0.84).
- **Modèles comparés :** GPT-4o seul, BM25-RAG, Dense-RAG (BioBERT), Self-RAG, et MedRAG-Verify (notre méthode).
- **Métriques :** Fidélité Factuelle (%), Taux d'Hallucination (%, plus bas = meilleur), Citation F1 (%), Couverture P0 (%) et Latence (s).

## 2. Résultats Principaux

**Table 1: Comparaison des performances sur le benchmark clinique multi-documents (n = 480)**

| Méthode | Fidélité (%) | Hallucinations (% ↓) | Citation F1 (%) | Couverture P0 (%) | Latence (s) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| LLM seul (sans RAG) | 64.2 | 24.8 | 31.5 | 28.0 | 1.9 |
| BM25-RAG | 78.4 | 14.2 | 68.1 | 64.5 | 2.6 |
| Dense-RAG (BioBERT) | 82.9 | 11.6 | 74.3 | 71.2 | 3.1 |
| Self-RAG | 86.5 | 8.9 | 79.8 | 77.6 | 4.8 |
| **MedRAG-Verify (Ours)** | **94.8** | **3.7** | **89.4** | **92.1** | 4.2 |

## 3. Étude d'Ablation

**Table 2: Impact de chaque module de MedRAG-Verify sur la fidélité clinique**

| Configuration | Fidélité (%) | Hallucinations (% ↓) | Citation F1 (%) |
| :--- | :---: | :---: | :---: |
| RAG hybride de base | 83.6 | 10.8 | 75.4 |
| + Pondération Niveau de Preuve | 88.2 | 7.9 | 82.0 |
| + Graphe de Cohérence Inter-Études | 91.5 | 5.6 | 86.7 |
| **+ Vérification NLI (Complet)** | **94.8** | **3.7** | **89.4** |

## 4. Limites & Considérations Éthiques
- Les résultats dépendent de la couverture des résumés en accès libre ; les protocoles cliniques payants complets peuvent manquer de détails posologiques.
- Outil conçu exclusivement comme aide à la synthèse bibliographique, jamais en substitution au diagnostic médical.`,
  },
];
