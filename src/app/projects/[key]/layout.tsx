import Link from "next/link";
import { notFound } from "next/navigation";
import { getProjectByKey } from "@/lib/actions/projects";
import { listFieldValues } from "@/lib/actions/tickets";
import { NewTicketButton } from "@/components/ticket/NewTicketButton";
import { QuickJump } from "@/components/layout/QuickJump";
import { MembersProvider } from "@/components/project/ProjectMembers";
import { ProjectSettingsButton } from "@/components/project/ProjectSettingsButton";

export default async function ProjectLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;
  const project = await getProjectByKey(key);
  if (!project) notFound();

  const fieldValues = await listFieldValues(project.id);

  return (
    <div className="flex h-screen flex-col">
      <header className="sticky top-0 z-20 shrink-0 border-b border-zinc-200 bg-white">
        <div className="flex flex-wrap items-center gap-3 px-3 py-2 sm:px-6 sm:py-3">
          <Link href="/?all=1" className="text-xs text-zinc-500 hover:underline whitespace-nowrap">
            ← Projects
          </Link>
          <h1 className="text-base font-bold text-zinc-900 sm:text-lg truncate">
            <span className="font-mono text-indigo-600">{project.key}</span>{" "}
            <span className="text-zinc-400">·</span> {project.name}
          </h1>
          <div className="flex flex-1 justify-center">
            <QuickJump currentProjectKey={project.key} />
          </div>
          <nav className="flex items-center gap-3 text-sm">
            <NewTicketButton
              projectId={project.id}
              projectKey={project.key}
              statuses={project.statuses}
              fieldValues={fieldValues}
            />
            <Link href={`/projects/${project.key}/board`} className="hover:underline">Board</Link>
            <Link href={`/projects/${project.key}/backlog`} className="hover:underline">Backlog</Link>
            <Link href={`/projects/${project.key}/epics`} className="hover:underline">Epics</Link>
            <Link href={`/projects/${project.key}/import`} className="hover:underline">Import</Link>
            <Link href={`/api-docs`} className="hover:underline text-zinc-500">API</Link>
            <ProjectSettingsButton
              key={`${project.members.join(",")}|${project.closed}`}
              projectId={project.id}
              members={project.members}
              closed={project.closed}
            />
          </nav>
        </div>
      </header>
      <MembersProvider members={project.members}>
        <main className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</main>
      </MembersProvider>
    </div>
  );
}
