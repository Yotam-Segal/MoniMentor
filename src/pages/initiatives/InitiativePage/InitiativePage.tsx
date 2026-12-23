import { useState } from 'react';
import { useApi, useAction } from '@/lib/hooks.ts';
import { api } from '@/lib/api.ts';
import BackLink from '@/components/ui/BackLink.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import ConfirmButton from '@/components/ui/ConfirmButton.tsx';
import NameDescriptionForm, { type NameDescription } from '@/components/ui/NameDescriptionForm.tsx';
import type { InitiativePageData } from '@shared/types.ts';
import SprintLinks from './SprintLinks.tsx';
import WorldLinks from './WorldLinks.tsx';
import RepoLinks from './RepoLinks.tsx';
import SiteLinks from './SiteLinks.tsx';
import InitiativeCharts from './InitiativeCharts.tsx';

export type LinkKind = 'sprints' | 'worlds' | 'repos' | 'sites';

// One project: its name and description, and which sprints, content worlds, repositories and Matomo sites belong to it.
export default function InitiativePage({ id }: { id: string }) {
  const url = `/api/initiatives/${id}`;
  const { data: page, setData: setPage, error: loadError } = useApi<InitiativePageData>(url);
  const { busy, error: actionError, run } = useAction();
  const [linksVersion, setLinksVersion] = useState(0); // bumped when a link changes; the graphs follow it
  const error = actionError || loadError;

  const back = <BackLink href="#/initiatives" label="חזרה לפרויקטים" />;
  if (!page) return <PageStatus error={error}>{back}</PageStatus>;

  const x = page.initiative;
  const linked: Record<LinkKind, string[]> = {
    sprints: x.sprints.map((s) => s.id),
    worlds: x.worlds.map((w) => w.id),
    repos: x.repos,
    sites: x.sites,
  };

  const handleSave = (values: NameDescription) =>
    run(async () => {
      const next = await api<InitiativePageData>('PUT', url, values);
      setPage(next);
      return next.initiative;
    });
  // Links are saved on their own, leaving unsaved typing in place.
  const handleLink = (kind: LinkKind, value: string, on: boolean) =>
    run(async () => {
      const rest = linked[kind].filter((v) => v !== value);
      setPage(await api('PUT', url, { [kind]: on ? [...rest, value] : rest }));
      setLinksVersion((v) => v + 1);
    });
  const handleDelete = () =>
    run(async () => {
      await api('DELETE', url);
      window.location.hash = '#/initiatives';
    });

  return (
    <section className="wide">
      {back}
      <h1 className="pagetitle">{x.name}</h1>
      {error && <p className="err">{error}</p>}

      <InitiativeCharts id={x.id} version={linksVersion} usage={page.usage} />

      <NameDescriptionForm
        title="פרטי הפרויקט"
        saved={x}
        rows={4}
        maxLength={5000}
        busy={busy}
        onSave={handleSave}
      />
      <SprintLinks
        sprints={page.allSprints}
        linked={linked.sprints}
        busy={busy}
        onLink={handleLink}
      />
      <WorldLinks worlds={page.allWorlds} linked={linked.worlds} busy={busy} onLink={handleLink} />
      <RepoLinks
        repos={page.allRepos}
        commits={page.commits}
        linked={linked.repos}
        busy={busy}
        onLink={handleLink}
      />

      <SiteLinks sites={page.allSites} linked={linked.sites} busy={busy} onLink={handleLink} />

      <div className="orgfilter">
        <ConfirmButton
          label="מחק פרויקט"
          question="למחוק את הפרויקט? הספרינטים, העולמות והמאגרים עצמם לא יימחקו."
          disabled={busy}
          onConfirm={handleDelete}
        />
      </div>
    </section>
  );
}
