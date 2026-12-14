import { useState } from 'react';
import { useApi, useAction } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import BackLink from '@/components/ui/BackLink.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import NameDescriptionForm, { type NameDescription } from '@/components/ui/NameDescriptionForm.tsx';
import LinkedInitiatives from '@/components/initiatives/LinkedInitiatives.tsx';
import type { WorldPageData } from '@shared/types.ts';
import WorldFiles from './WorldFiles.tsx';
import WorldSprints from './WorldSprints.tsx';
import { uploadFile } from './WorldPage.utils.ts';

// One content world: its description, its files, and the sprints whose agents read it.
export default function WorldPage({ id }: { id: string }) {
  const url = `/api/worlds/${id}`;
  const { data: page, setData: setPage, error: loadError } = useApi<WorldPageData>(url);
  const { busy, error: actionError, run } = useAction();
  const [reading, setReading] = useState(''); // the file being uploaded
  const [uploadErrors, setUploadErrors] = useState<string[]>([]);
  const errors = [loadError, actionError, ...uploadErrors].filter(Boolean);

  // Every action starts by clearing what the last upload reported.
  const act = <R,>(fn: () => Promise<R>) => {
    setUploadErrors([]);
    return run(fn);
  };

  const back = <BackLink href="#/worlds" label="חזרה לעולמות התוכן" />;
  if (!page) return <PageStatus error={errors[0]}>{back}</PageStatus>;

  const { world } = page;

  const handleSave = (values: NameDescription) =>
    act(async () => {
      const next = await api<WorldPageData>('PUT', url, values);
      setPage(next);
      return next.world;
    });
  // Linking and files are saved on their own, leaving unsaved typing in place.
  const handleLink = (projectId: string, on: boolean) =>
    act(async () => {
      const ids = world.projects.map((p) => p.id).filter((p) => p !== projectId);
      setPage(await api('PUT', url, { projects: on ? [...ids, projectId] : ids }));
    });
  const handleDeleteFile = (fileId: string) =>
    act(async () => setPage(await api('DELETE', `${url}/files/${fileId}`)));
  const handleDeleteWorld = () =>
    act(async () => {
      await api('DELETE', url);
      window.location.hash = '#/worlds';
    });
  // One file after the other; a file that fails is reported and the rest still go up.
  const handleAddFiles = (files: File[]) => {
    if (busy || !files.length) return;
    act(async () => {
      const failed: string[] = [];
      for (const file of files) {
        setReading(file.name);
        try {
          setPage(await uploadFile(id, file));
        } catch (e) {
          failed.push(`${file.name}: ${e.message}`);
        }
      }
      setReading('');
      setUploadErrors(failed);
    });
  };

  return (
    <section className="wide">
      {back}
      <h1 className="pagetitle">🌍 {world.name}</h1>
      {errors.map((e) => (
        <p key={e} className="err">
          ⚠️ {e}
        </p>
      ))}

      <NameDescriptionForm
        title="תיאור העולם"
        saved={world}
        rows={9}
        maxLength={20000}
        placeholder="מה התחום, מושגים חשובים, כללים והחלטות שכדאי שהסוכנים יכירו"
        busy={busy}
        onSave={handleSave}
      />
      <WorldFiles
        page={page}
        url={url}
        busy={busy}
        reading={reading}
        onAdd={handleAddFiles}
        onDelete={handleDeleteFile}
      />
      <LinkedInitiatives query={`world=${id}`} />
      <WorldSprints page={page} busy={busy} onLink={handleLink} />

      <div className="orgfilter">
        <ConfirmButton
          label="🗑️ מחק עולם תוכן"
          question="למחוק את העולם ואת הקבצים שלו? אי אפשר לשחזר."
          disabled={busy}
          onConfirm={handleDeleteWorld}
        />
      </div>
    </section>
  );
}
