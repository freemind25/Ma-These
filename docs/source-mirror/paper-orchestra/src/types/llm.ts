export type LlmProvider =
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'mistral'
  | 'openrouter'
  | 'ollama';

export type EngineMode = 'local' | 'llm';

export interface LlmConfig {
  provider: LlmProvider;
  apiKey: string;
  model: string;
  baseUrl?: string;
  temperature: number;
  semanticScholarApiKey?: string;
}

export const PROVIDER_PRESETS: Record<
  LlmProvider,
  {
    label: string;
    defaultModel: string;
    models: string[];
    placeholderKey: string;
    defaultBaseUrl?: string;
    helpText: string;
  }
> = {
  gemini: {
    label: 'Google Gemini (officiel PaperOrchestra)',
    defaultModel: 'gemini-2.5-pro',
    models: ['gemini-2.5-pro', 'gemini-2.5-flash', 'gemini-3.1-pro-preview', 'gemini-3-flash-preview'],
    placeholderKey: 'AIza...',
    helpText: 'Modèle natif utilisé par google-research/paper-orchestra (Google AI Studio).',
  },
  openai: {
    label: 'OpenAI (GPT-4o / o3)',
    defaultModel: 'gpt-4o',
    models: ['gpt-4o', 'gpt-4o-mini', 'o3-mini'],
    placeholderKey: 'sk-...',
    helpText: 'Compatible avec la rédaction LaTeX, le raisonnement et AgentReview.',
  },
  anthropic: {
    label: 'Anthropic Claude',
    defaultModel: 'claude-3-7-sonnet-latest',
    models: ['claude-3-7-sonnet-latest', 'claude-3-5-sonnet-latest', 'claude-3-5-haiku-latest'],
    placeholderKey: 'sk-ant-...',
    helpText: 'Excellente fidélité rédactionnelle académique et structure LaTeX.',
  },
  mistral: {
    label: 'Mistral AI',
    defaultModel: 'mistral-large-latest',
    models: ['mistral-large-latest', 'mistral-medium-latest'],
    placeholderKey: 'Votre clé Mistral...',
    helpText: 'Idéal pour les manuscrits bilingues français / anglais.',
  },
  openrouter: {
    label: 'OpenRouter (Multi-modèles)',
    defaultModel: 'google/gemini-2.5-pro-preview',
    models: ['google/gemini-2.5-pro-preview', 'anthropic/claude-3.7-sonnet', 'openai/gpt-4o'],
    placeholderKey: 'sk-or-v1-...',
    defaultBaseUrl: 'https://openrouter.ai/api/v1',
    helpText: 'Accès unifié à Gemini, Claude, GPT-4o et modèles open-source.',
  },
  ollama: {
    label: 'Ollama (Local 100% privé)',
    defaultModel: 'qwen2.5:14b',
    models: ['qwen2.5:14b', 'llama3.3:70b', 'mistral-nemo'],
    placeholderKey: '(Optionnel en local)',
    defaultBaseUrl: 'http://127.0.0.1:11434',
    helpText: 'Exécution locale sans aucune donnée envoyée sur Internet.',
  },
};
