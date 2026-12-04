// Бесплатные OpenAI-совместимые сервисы без ключа. Порядок в списке = порядок перебора в режиме «Авто».

export type ProviderId = 'vireonix' | 'apikeyfreellm' | 'pollinations' | 'openrouter';
export type Choice = ProviderId | 'auto';

export type Provider = { id: ProviderId; title: string; url: string; model: string; note: string };

export const PROVIDERS: Provider[] = [
  { id: 'vireonix', title: 'Vireonix', url: 'https://vireonix.ai/v1/chat/completions', model: 'auto', note: 'Сам выбирает модель под задачу. По их тексту, чаты могут идти на улучшение моделей.' },
  { id: 'apikeyfreellm', title: 'ApiKeyFreeLLM', url: 'https://api.apikeyfreellm.com/v1/chat/completions', model: 'free-ai', note: 'Быстрая открытая модель на 35 млрд параметров, контекст 32 тыс. токенов. Пишет логи запросов с IP.' },
  { id: 'pollinations', title: 'Pollinations', url: 'https://text.pollinations.ai/openai', model: 'openai', note: 'Сначала «думает», поэтому первое слово приходит позже.' },
];

/** OpenRouter: свой ключ и своя модель, поэтому в перебор «Авто» не входит. */
export const OPENROUTER: Provider = { id: 'openrouter', title: 'OpenRouter', url: 'https://openrouter.ai/api/v1/chat/completions', model: '', note: 'Свой ключ и любая модель из каталога OpenRouter.' };

export const provider = (id: ProviderId) => (id === 'openrouter' ? OPENROUTER : (PROVIDERS.find((p) => p.id === id) as Provider));

export type ORModel = { id: string; name: string; free: boolean; context: number };
