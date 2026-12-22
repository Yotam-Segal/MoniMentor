import PageTitle from '@/components/ui/PageTitle.tsx';
import { useApi } from '@/lib/hooks.ts';
import ProjectGrid from '@/components/projects/ProjectCard/ProjectGrid.tsx';
import NewProject from '@/components/projects/MockForms/NewProject.tsx';
import PageMessage from '@/components/ui/PageMessage.tsx';
import type { ProjectSummary } from '@shared/types.ts';

// All the sprints of the signed-in manager's organization, as tiles.
export default function ProjectsPage() {
  // Without a team parameter the server returns everything under the signed-in manager.
  const { data: projects, error } = useApi<ProjectSummary[]>('/api/projects');

  return (
    <section className="wide">
      <PageTitle icon="projects">ספרינטים</PageTitle>
      <p className="muted">
        כל הספרינטים שקשורים אליך ואל הארגון שלך. לחץ על ספרינט כדי לראות את התכלול שלו.
      </p>
      <NewProject />
      {!projects && <PageMessage error={error} />}
      {projects?.length === 0 && <p className="muted">אין ספרינטים להצגה.</p>}
      {projects?.length > 0 && <ProjectGrid projects={projects} />}
    </section>
  );
}
