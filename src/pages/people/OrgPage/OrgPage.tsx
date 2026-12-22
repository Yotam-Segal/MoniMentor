import PageTitle from '@/components/ui/PageTitle.tsx';
import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import PageMessage from '@/components/ui/PageMessage.tsx';
import OrgEditor from '@/components/people/OrgEditor/OrgEditor.tsx';
import ProjectGrid from '@/components/projects/ProjectCard/ProjectGrid.tsx';
import type { OrgNode, ProjectSummary, PublicPerson } from '@shared/types.ts';
import OrgTreeNode from './OrgTreeNode.tsx';
import TeamPicker from './TeamPicker.tsx';
import { collectTeams } from './OrgPage.utils.ts';

// The org chart: the whole org or one team, with the team's sprints. In edit mode people are moved and added.
export default function OrgPage() {
  const { data: tree, setData: setTree, error: treeError } = useApi<OrgNode>('/api/org');
  const [teamId, setTeamId] = useState(''); // '' = full org

  const [editing, setEditing] = useState(false);
  const [selectedId, setSelectedId] = useState('');
  // The people who can be added are needed only while editing.
  const poolApi = useApi<PublicPerson[]>(editing ? '/api/org/pool' : null);
  const error = treeError || poolApi.error;

  // `refresh: tree`: membership may have changed in edit mode. A team without projects shows none.
  const projects =
    useApi<ProjectSummary[]>(teamId ? `/api/projects?team=${teamId}` : null, { refresh: tree })
      .data ?? [];

  const teams = tree ? collectTeams(tree) : [];
  const focused = teams.find((t) => t.id === teamId);

  const handleToggleEditing = () => {
    setEditing((v) => !v);
    setSelectedId('');
    setTeamId('');
  };
  const handleEdited = (state: { tree: OrgNode; pool: PublicPerson[] }) => {
    setTree(state.tree);
    poolApi.setData(state.pool);
  };

  return (
    <section className="wide">
      <PageTitle icon="org">מבנה ארגוני</PageTitle>
      {editing && (
        <p className="muted">{'מצב עריכה: לחץ על אדם בעץ כדי לבחור אותו. השינויים נשמרים מיד.'}</p>
      )}
      {tree && (
        <div className="orgfilter">
          <button type="button" onClick={handleToggleEditing}>
            {editing ? 'סיום עריכה' : 'עריכת המבנה'}
          </button>
        </div>
      )}
      {editing && tree && (
        <OrgEditor
          tree={tree}
          pool={poolApi.data ?? []}
          selectedId={selectedId}
          onSelect={setSelectedId}
          onChange={handleEdited}
        />
      )}
      {!editing && teams.length > 1 && (
        <TeamPicker teams={teams} value={teamId} onChange={setTeamId} />
      )}
      {(error || !tree) && <PageMessage error={error} />}
      {tree && (
        <div className="orgscroll">
          <ul className="orgtree root">
            <OrgTreeNode
              node={focused ?? tree}
              onPick={editing ? setSelectedId : undefined}
              selectedId={selectedId}
            />
          </ul>
        </div>
      )}
      {focused && projects.length > 0 && (
        <div className="projects">
          <h2>ספרינטים וחזיתות עבודה של הצוות</h2>
          <ProjectGrid projects={projects} />
        </div>
      )}
    </section>
  );
}
