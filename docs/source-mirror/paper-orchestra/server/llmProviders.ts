import { LlmConfig } from '../src/types/llm';

export interface LlmCallResult {
  text: string;
  model: string;
  provider: string;
}

export async function callLlmProvider(
  config: LlmConfig,
  systemPrompt: string,
  userPrompt: string
): Promise<LlmCallResult> {
  const { provider, apiKey, model, baseUrl, temperature } = config;
  const temp = typeof temperature === 'number' ? temperature : 0.4;

  if (provider !== 'ollama' && !apiKey?.trim()) {
    throw new Error(`Clé API manquante pour le fournisseur ${provider}.`);
  }

  if (provider === 'gemini') {
    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey.trim())}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userPrompt }] }],
        generationConfig: { temperature: temp },
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Erreur Gemini (${res.status})`);
    }
    const text =
      data?.candidates?.[0]?.content?.parts?.map((p: { text?: string }) => p.text ?? '').join('') ||
      '';
    return { text: text.trim(), model, provider };
  }

  if (provider === 'anthropic') {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 4096,
        temperature: temp,
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error?.message || `Erreur Anthropic (${res.status})`);
    }
    const text =
      data?.content?.map((c: { text?: string }) => c.text ?? '').join('') || '';
    return { text: text.trim(), model, provider };
  }

  if (provider === 'ollama') {
    const root = (baseUrl || 'http://127.0.0.1:11434').replace(/\/$/, '');
    const res = await fetch(`${root}/api/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        stream: false,
        options: { temperature: temp },
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      throw new Error(data?.error || `Erreur Ollama (${res.status})`);
    }
    return { text: (data?.message?.content || '').trim(), model, provider };
  }

  // OpenAI, Mistral, OpenRouter (OpenAI-compatible)
  const defaultUrls: Record<string, string> = {
    openai: 'https://api.openai.com/v1/chat/completions',
    mistral: 'https://api.mistral.ai/v1/chat/completions',
    openrouter: 'https://openrouter.ai/api/v1/chat/completions',
  };
  const endpoint = baseUrl?.trim()
    ? `${baseUrl.replace(/\/$/, '')}/chat/completions`
    : defaultUrls[provider];

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey.trim()}`,
  };
  if (provider === 'openrouter') {
    headers['HTTP-Referer'] = 'https://paper-orchestra-studio.local';
    headers['X-Title'] = 'PaperOrchestra Studio';
  }

  const res = await fetch(endpoint, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: temp,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userPrompt },
      ],
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    throw new Error(data?.error?.message || `Erreur ${provider} (${res.status})`);
  }
  const text = data?.choices?.[0]?.message?.content || '';
  return { text: text.trim(), model, provider };
}
