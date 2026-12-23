import { useState, type FormEvent } from 'react';
import SelectField from '@/components/ui/SelectField.tsx';
import TextField from '@/components/ui/TextField.tsx';
import type { ModelChange, ModelProvider, ModelStatus, OrgModelSignIn } from '@shared/types.ts';
import { PROVIDERS, SIGN_INS } from './ModelCard.store.ts';

type ModelFormProps = {
  status: ModelStatus;
  busy: boolean;
  /** Resolves true once the model answered and the choice was saved. */
  onSave: (change: ModelChange) => Promise<boolean>;
};

// Choosing the model and its details. A saved key is never shown; leaving it empty keeps it.
export default function ModelForm({ status, busy, onSave }: ModelFormProps) {
  const { claude, organization } = status;
  const [provider, setProvider] = useState<ModelProvider>(status.provider);
  const [baseUrl, setBaseUrl] = useState(organization.baseUrl);
  const [model, setModel] = useState(organization.model);
  const [signIn, setSignIn] = useState<OrgModelSignIn>(organization.signIn);
  const [ssoHosts, setSsoHosts] = useState(organization.ssoHosts);
  const [apiKey, setApiKey] = useState('');
  const [saved, setSaved] = useState(false);

  const isClaude = provider === 'claude';
  const hasKey = isClaude ? claude.hasKey : organization.hasKey && baseUrl === organization.baseUrl;

  function handleProvider(next: ModelProvider) {
    setProvider(next);
    // A key typed for one model must not reach the other.
    setApiKey('');
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setSaved(false);
    const change = isClaude
      ? { provider, apiKey }
      : { provider, apiKey, baseUrl, model, signIn, ssoHosts };
    if (!(await onSave(change))) return;
    setApiKey('');
    setSaved(true);
  }

  return (
    <form className="connform" onSubmit={handleSubmit} onChange={() => setSaved(false)}>
      <SelectField
        label="המודל"
        options={PROVIDERS}
        value={provider}
        onChange={(e) => handleProvider(e.target.value as ModelProvider)}
      />
      {!isClaude && (
        <>
          <TextField
            label="כתובת (API תואם OpenAI)"
            dir="ltr"
            placeholder="https://open-webui.your-company.com/openai"
            required
            value={baseUrl}
            onChange={(e) => setBaseUrl(e.target.value)}
          />
          <TextField
            label="שם המודל, כמו שהוא מופיע בשרת"
            dir="ltr"
            required
            value={model}
            onChange={(e) => setModel(e.target.value)}
          />
          <SelectField
            label="התחברות"
            options={SIGN_INS}
            value={signIn}
            onChange={(e) => setSignIn(e.target.value as OrgModelSignIn)}
          />
        </>
      )}
      {(isClaude || signIn === 'key') && (
        <TextField
          label={hasKey ? 'מפתח API (שמור; ריק = בלי שינוי)' : 'מפתח API'}
          type="password"
          dir="ltr"
          autoComplete="new-password"
          required={!hasKey}
          value={apiKey}
          onChange={(e) => setApiKey(e.target.value)}
        />
      )}
      {!isClaude && signIn === 'windows' && (
        <TextField
          label="שרת הזדהות בדומיין אחר (לא חובה)"
          dir="ltr"
          placeholder="sso.your-company.com"
          value={ssoHosts}
          onChange={(e) => setSsoHosts(e.target.value)}
        />
      )}
      <div className="orgfilter">
        <button type="submit" disabled={busy}>
          {busy ? 'בודק שהמודל עונה…' : 'בדוק ושמור'}
        </button>
        {saved && <span className="muted small">המודל ענה, והבחירה נשמרה.</span>}
      </div>
    </form>
  );
}
