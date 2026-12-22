import type { AiProviderConfig, ParsedFile } from '../../types/atlas';

export interface AiExplanationRequest {
  config: AiProviderConfig;
  task: 'explain-module' | 'summarize-architecture' | 'ask-codebase' | 'explain-dependencies';
  prompt: string;
  contextFiles?: Pick<ParsedFile, 'path' | 'language' | 'content' | 'imports' | 'exports'>[];
}

export interface AiExplanationResponse {
  content: string;
  provider: AiProviderConfig['provider'];
  model: string;
}

export function isAiConfigured(config: AiProviderConfig): boolean {
  if (config.provider === 'none') return false;
  if (!config.consentGranted) return false;
  if (config.provider === 'local') return Boolean(config.endpointUrl.trim());
  return Boolean(config.apiKey.trim());
}

/**
 * Optional BYO-key AI explanation runner.
 * Never sends any repository source code unless the user explicitly selects a provider,
 * supplies their own key/endpoint, and grants explicit data-sharing consent.
 */
export async function runAiExplanation(req: AiExplanationRequest): Promise<AiExplanationResponse> {
  const { config, prompt, contextFiles = [] } = req;

  if (config.provider === 'none') {
    throw new Error('No AI provider is configured. Configure an optional provider in Settings.');
  }
  if (!config.consentGranted) {
    throw new Error(
      'Explicit consent is required before sending any source code snippet to an external AI provider. Enable consent in Settings.',
    );
  }

  const contextBlock = contextFiles
    .slice(0, 4)
    .map(
      (f) =>
        `### ${f.path} (${f.language})\n\`\`\`${f.language}\n${f.content.slice(0, 4000)}\n\`\`\``,
    )
    .join('\n\n');

  const systemPrompt =
    'You are RepoAtlas AI Assistant. Explain software architecture clearly, concisely, and factually based only on the supplied code context. Cite file paths.';
  const userMessage = contextBlock ? `${prompt}\n\nContext:\n${contextBlock}` : prompt;

  if (config.provider === 'openai-compatible' || config.provider === 'local') {
    const endpoint = config.endpointUrl.trim() || 'https://api.openai.com/v1/chat/completions';
    const model = config.model.trim() || (config.provider === 'local' ? 'llama3' : 'gpt-4o-mini');
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    if (config.apiKey.trim()) headers.Authorization = `Bearer ${config.apiKey.trim()}`;

    const resp = await fetch(endpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        model,
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userMessage },
        ],
        temperature: 0.2,
      }),
    });
    if (!resp.ok) {
      throw new Error(`AI provider returned HTTP ${resp.status}. Verify endpoint, model, and API key.`);
    }
    const data = (await resp.json()) as {
      choices?: { message?: { content?: string } }[];
    };
    const text = data.choices?.[0]?.message?.content;
    if (!text) throw new Error('Provider returned an empty response.');
    return { content: text, provider: config.provider, model };
  }

  if (config.provider === 'gemini') {
    const model = config.model.trim() || 'gemini-2.0-flash';
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(config.apiKey.trim())}`;
    const resp = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        system_instruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      }),
    });
    if (!resp.ok) throw new Error(`Gemini API returned HTTP ${resp.status}.`);
    const data = (await resp.json()) as {
      candidates?: { content?: { parts?: { text?: string }[] } }[];
    };
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!text) throw new Error('Gemini returned an empty response.');
    return { content: text, provider: 'gemini', model };
  }

  if (config.provider === 'anthropic') {
    const model = config.model.trim() || 'claude-3-5-sonnet-20241022';
    const resp = await fetch(config.endpointUrl.trim() || 'https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': config.apiKey.trim(),
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1024,
        system: systemPrompt,
        messages: [{ role: 'user', content: userMessage }],
      }),
    });
    if (!resp.ok) throw new Error(`Anthropic API returned HTTP ${resp.status}. Note: browser CORS may require a local proxy.`);
    const data = (await resp.json()) as { content?: { text?: string }[] };
    const text = data.content?.[0]?.text;
    if (!text) throw new Error('Anthropic returned an empty response.');
    return { content: text, provider: 'anthropic', model };
  }

  throw new Error('Unsupported AI provider.');
}
