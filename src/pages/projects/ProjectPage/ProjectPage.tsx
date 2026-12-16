import { useState } from 'react';
import { useApi } from '@/lib/hooks.ts';
import BackLink from '@/components/ui/BackLink.tsx';
import PageStatus from '@/components/ui/PageStatus.tsx';
import LinkedInitiatives from '@/components/initiatives/LinkedInitiatives.tsx';
import ProjectWorlds from '@/components/projects/ProjectWorlds.tsx';
import type { ProjectDetail } from '@shared/types.ts';
import ProjectHeader from './ProjectHeader.tsx';
import ProjectProgress from './ProjectProgress.tsx';
import ProjectCharts from './ProjectCharts.tsx';
import ProjectTickets from './ProjectTickets.tsx';
import ProjectCommits from './ProjectCommits.tsx';

// One sprint: its state, the projects and content worlds it belongs to, graphs, tasks and code.
export default function ProjectPage({ id }: { id: string }) {
  const [version, setVersion] = useState(0); // bumped after a change in Jira; the graphs follow it too
  const { data: project, error } = useApi<ProjectDetail>(`/api/project/${id}`, {
    refresh: version,
  });

  const handleTasksChanged = () => setVersion((v) => v + 1);

  if (!project) return <PageStatus error={error} />;

  return (
    <section className="wide person">
      <BackLink href="#/org" history />
      <ProjectHeader project={project} />
      <ProjectProgress project={project} />
      <LinkedInitiatives key={`initiatives-${project.id}`} query={`sprint=${project.id}`} />
      <ProjectWorlds key={`worlds-${project.id}`} projectId={project.id} />
      <ProjectCharts key={project.id} project={project} version={version} />
      <ProjectTickets project={project} onChange={handleTasksChanged} />
      <ProjectCommits commits={project.commits} />
    </section>
  );
}
