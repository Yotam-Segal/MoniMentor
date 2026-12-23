// Which model the app talks to, as chosen in the settings screen. Kept on this machine (git-ignored), and the keys are
// never sent to the browser. Until something is saved there, the values of .env count.
import type { ModelProvider, OrgModelSignIn } from '@shared/types.ts';
import { readLive, writeLive } from './data.ts';

export type OrgModelSettings = {
  /** An OpenAI-compatible address, without a closing slash. */
  baseUrl: string;
  model: string;
  signIn: OrgModelSignIn;
  apiKey: string;
  /** Other servers the Windows sign-in may pass through, separated by commas. */
  ssoHosts: string;
};
export type ModelSettings = {
  provider: ModelProvider;
  claude: { apiKey: string };
  organization: OrgModelSettings;
};

const env = (name: string) => (process.env[name] ?? '').trim();

function fromEnv(): ModelSettings {
  const apiKey = env('LLM_API_KEY');
  return {
    provider: env('LLM_BASE_URL') ? 'organization' : 'claude',
    claude: { apiKey: '' },
    organization: {
      baseUrl: env('LLM_BASE_URL').replace(/\/+$/, ''),
      model: env('LLM_MODEL'),
      signIn: apiKey === 'none' ? 'none' : apiKey ? 'key' : 'windows',
      apiKey: apiKey === 'none' ? '' : apiKey,
      ssoHosts: env('LLM_SSO_HOSTS'),
    },
  };
}

/** The settings in force. */
export function readModelSettings(): ModelSettings {
  const { claude, ...rest } = readLive<ModelSettings>('model') ?? fromEnv();
  return { ...rest, claude: { apiKey: claude.apiKey || env('ANTHROPIC_API_KEY') } };
}

/** Deletes the saved keys. The choice stays, so that nothing moves from the organization's model to Claude unasked. */
export function deleteModelKeys(): void {
  const saved = readLive<ModelSettings>('model');
  if (!saved) return;
  const organization = { ...saved.organization, apiKey: '' };
  writeLive('model', { ...saved, claude: { apiKey: '' }, organization });
}

/** Saves the choice; from now on it counts instead of .env. */
export function saveModelSettings(settings: ModelSettings): void {
  // A key that came from .env stays only there, so that changing it there keeps working.
  const { apiKey } = settings.claude;
  const claude = { apiKey: apiKey === env('ANTHROPIC_API_KEY') ? '' : apiKey };
  writeLive('model', { ...settings, claude });
}
