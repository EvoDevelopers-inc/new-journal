export type Theme = 'auto' | 'dark' | 'light';

export type Settings = {
  /** Показывать новый интерфейс вместо оригинального */
  enabled: boolean;
  theme: Theme;
  accent: string;
  motion: boolean;
};

export const DEFAULTS: Settings = {
  enabled: true,
  theme: 'dark',
  accent: '#5eead4',
  motion: true,
};

export const ACCENTS: ReadonlyArray<{ value: string; label: string }> = [
  { value: '#5eead4', label: 'Бирюзовый' },
  { value: '#a78bfa', label: 'Фиолетовый' },
  { value: '#60a5fa', label: 'Синий' },
  { value: '#fbbf24', label: 'Янтарный' },
  { value: '#fb7185', label: 'Розовый' },
];

export async function loadSettings(): Promise<Settings> {
  const stored = await chrome.storage.sync.get({ ...DEFAULTS });
  return { ...DEFAULTS, ...stored } as Settings;
}

export function saveSettings(patch: Partial<Settings>): Promise<void> {
  return chrome.storage.sync.set(patch);
}

export function onSettingsChange(cb: (s: Settings) => void): void {
  chrome.storage.onChanged.addListener((_changes, area) => {
    if (area === 'sync') void loadSettings().then(cb);
  });
}
