"use client";
import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
  type DragStartEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  rectSortingStrategy,
  useSortable,
  arrayMove,
} from "@dnd-kit/sortable";
import type { Project } from "@/lib/db/schema";
import {
  setDefaultProject,
  reorderProject,
  updateProject,
  type TicketCounts,
} from "@/lib/actions/projects";
import { NewProjectModal } from "./NewProjectModal";
import { RefreshButton } from "@/components/ui/RefreshButton";

type View = "all" | "favorite" | "closed";

const VIEWS: { value: View; label: string }[] = [
  { value: "all", label: "All" },
  { value: "favorite", label: "Favorite" },
  { value: "closed", label: "Closed" },
];

const EMPTY_TEXT: Record<View, string> = {
  all: "No projects yet. Create one above.",
  favorite: "No favorite projects.",
  closed: "No closed projects.",
};

const VIEW_STORAGE_KEY = "projects-view";

function isView(v: string | null): v is "favorite" | "closed" {
  return v === "favorite" || v === "closed";
}

function inView(p: Project, view: View) {
  if (view === "closed") return p.closed;
  if (view === "favorite") return p.favorite && !p.closed;
  return !p.closed;
}

const TYPE_DOTS = [
  { type: "epic", color: "bg-purple-500" },
  { type: "story", color: "bg-green-500" },
  { type: "task", color: "bg-blue-500" },
  { type: "bug", color: "bg-red-500" },
];

function TicketSummary({ statuses, counts }: { statuses: string[]; counts?: TicketCounts }) {
  if (!counts || counts.total === 0) return <p className="mt-2 text-xs text-zinc-400">No tickets</p>;
  const orderedStatuses = [
    ...statuses,
    ...Object.keys(counts.byStatus).filter((s) => !statuses.includes(s)),
  ].filter((s) => counts.byStatus[s]);

  return (
    <div className="mt-2 space-y-1 text-xs text-zinc-500">
      <p className="flex flex-wrap items-center gap-x-2">
        <span className="font-medium text-zinc-700">
          {counts.total} {counts.total === 1 ? "ticket" : "tickets"}
        </span>
        {TYPE_DOTS.filter((t) => counts.byType[t.type]).map((t) => (
          <span key={t.type} className="flex items-center gap-1">
            <span className={`h-2 w-2 rounded-full ${t.color}`} />
            {counts.byType[t.type]} {t.type}
          </span>
        ))}
      </p>
      <p>{orderedStatuses.map((s) => `${counts.byStatus[s]} ${s}`).join(" · ")}</p>
    </div>
  );
}

function SortableProjectCard({
  p,
  counts,
  onSetDefault,
  onToggleFavorite,
  onToggleClosed,
  pending,
}: {
  p: Project;
  counts?: TicketCounts;
  onSetDefault: (p: Project) => void;
  onToggleFavorite: (p: Project) => void;
  onToggleClosed: (p: Project) => void;
  pending: boolean;
}) {
  const { attributes, listeners, setNodeRef, isDragging } = useSortable({ id: p.id });

  return (
    <li
      ref={setNodeRef}
      style={{ opacity: isDragging ? 0.3 : 1 }}
      className="relative flex flex-col rounded-lg border border-zinc-200 bg-white p-4 hover:bg-zinc-50"
    >
      <div
        className="absolute left-3 top-3 cursor-grab text-zinc-300 hover:text-zinc-500 select-none"
        {...attributes}
        {...listeners}
      >
        ⠿
      </div>
      {!p.closed && (
        <button
          onClick={() => onToggleFavorite(p)}
          disabled={pending}
          title={p.favorite ? "Unfavorite" : "Favorite"}
          className={`absolute right-3 top-3 rounded p-1 text-lg leading-none ${
            p.favorite ? "text-amber-500" : "text-zinc-300 hover:text-amber-400"
          }`}
          aria-label={p.favorite ? "Unfavorite" : "Favorite"}
        >
          {p.favorite ? "★" : "☆"}
        </button>
      )}
      <Link href={`/projects/${p.key}/board`} className="mb-3 block px-6">
        <div className="flex items-center justify-between">
          <span className="font-mono text-sm text-indigo-600">{p.key}</span>
          <span className="text-xs text-zinc-500">{new Date(p.createdAt).toLocaleDateString()}</span>
        </div>
        <h3 className="mt-1 font-semibold text-zinc-900">{p.name}</h3>
        {p.description && <p className="mt-1 text-sm text-zinc-600">{p.description}</p>}
        <TicketSummary statuses={p.statuses} counts={counts} />
      </Link>
      <div className="mt-auto flex items-center justify-between border-t border-zinc-200 px-6 pt-3 text-xs text-zinc-600">
        {!p.closed && (
          <label className="flex items-center gap-1.5">
            <input
              type="checkbox"
              checked={p.isDefault}
              disabled={pending || p.isDefault}
              onChange={() => onSetDefault(p)}
              className="accent-indigo-600"
            />
            Make it default
          </label>
        )}
        <button
          onClick={() => onToggleClosed(p)}
          disabled={pending}
          className="ml-auto text-zinc-500 hover:text-zinc-800"
        >
          {p.closed ? "Reopen" : "Close"}
        </button>
      </div>
    </li>
  );
}

export function ProjectsList({
  projects: initial,
  counts,
}: {
  projects: Project[];
  counts: Record<string, TicketCounts>;
}) {
  const [projects, setProjects] = useState(initial);
  const [prevInitial, setPrevInitial] = useState(initial);
  if (initial !== prevInitial) {
    setPrevInitial(initial);
    setProjects(initial);
  }
  const [activeId, setActiveId] = useState<string | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  const router = useRouter();
  const sp = useSearchParams();
  const pathname = usePathname();
  const restored = useRef(false);

  const urlView = sp.get("view");
  const view: View = isView(urlView) ? urlView : "all";
  const visible = projects.filter((p) => inView(p, view));

  useEffect(() => {
    if (restored.current) return;
    restored.current = true;
    if (sp.get("view")) return;
    try {
      const saved = localStorage.getItem(VIEW_STORAGE_KEY);
      if (isView(saved)) {
        const next = new URLSearchParams(sp.toString());
        next.set("view", saved);
        router.replace(`${pathname}?${next.toString()}`);
      }
    } catch {}
  }, [sp, pathname, router]);

  function selectView(v: View) {
    const next = new URLSearchParams(sp.toString());
    if (v === "all") next.delete("view");
    else next.set("view", v);
    const qs = next.toString();
    router.push(qs ? `${pathname}?${qs}` : pathname);
    try {
      if (v === "all") localStorage.removeItem(VIEW_STORAGE_KEY);
      else localStorage.setItem(VIEW_STORAGE_KEY, v);
    } catch {}
  }

  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 5 } }));
  const activeProject = activeId ? projects.find((p) => p.id === activeId) ?? null : null;

  function setDefault(p: Project) {
    if (p.isDefault) return;
    start(async () => {
      await setDefaultProject(p.id);
      router.refresh();
    });
  }

  function toggleFavorite(p: Project) {
    start(async () => {
      await updateProject(p.id, { favorite: !p.favorite });
      router.refresh();
    });
  }

  function toggleClosed(p: Project) {
    start(async () => {
      await updateProject(p.id, { closed: !p.closed });
      router.refresh();
    });
  }

  function onDragStart(e: DragStartEvent) {
    setActiveId(String(e.active.id));
  }

  function onDragEnd(e: DragEndEvent) {
    setActiveId(null);
    const { active, over } = e;
    if (!over || active.id === over.id) return;

    const fromIdx = visible.findIndex((p) => p.id === active.id);
    const toIdx = visible.findIndex((p) => p.id === over.id);
    if (fromIdx < 0 || toIdx < 0) return;

    const newVisible = arrayMove(visible, fromIdx, toIdx);
    const before = newVisible[toIdx - 1] ?? null;
    const after = newVisible[toIdx + 1] ?? null;
    const moved = newVisible[toIdx];

    // Place the moved item next to its visible neighbour in the full list.
    const rest = projects.filter((p) => p.id !== moved.id);
    const at = before
      ? rest.findIndex((p) => p.id === before.id) + 1
      : after
        ? rest.findIndex((p) => p.id === after.id)
        : rest.length;
    setProjects([...rest.slice(0, at), moved, ...rest.slice(at)]);

    start(async () => {
      await reorderProject({
        id: moved.id,
        beforeId: before?.id ?? null,
        afterId: after?.id ?? null,
      });
    });
  }

  return (
    <div className="mx-auto max-w-4xl p-4 sm:p-8">
      <header className="mb-8 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-zinc-900">Projects</h1>
        <div className="flex items-center gap-2">
          <RefreshButton />
          <button
            onClick={() => setOpen(true)}
            className="rounded bg-indigo-600 px-4 py-2 text-sm text-white hover:bg-indigo-700"
          >
            + New Project
          </button>
        </div>
      </header>

      <div className="mb-4 inline-flex rounded border border-zinc-300 bg-white p-0.5 text-sm">
        {VIEWS.map((v) => (
          <button
            key={v.value}
            onClick={() => selectView(v.value)}
            className={`rounded px-3 py-1 ${
              view === v.value ? "bg-indigo-600 text-white" : "text-zinc-600 hover:bg-zinc-100"
            }`}
          >
            {v.label}
          </button>
        ))}
      </div>

      {visible.length === 0 ? (
        <p className="text-zinc-500">{EMPTY_TEXT[view]}</p>
      ) : (
        <DndContext id="projects-dnd" sensors={sensors} collisionDetection={closestCenter} onDragStart={onDragStart} onDragEnd={onDragEnd}>
          <SortableContext items={visible.map((p) => p.id)} strategy={rectSortingStrategy}>
            <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {visible.map((p) => (
                <SortableProjectCard
                  key={p.id}
                  p={p}
                  counts={counts[p.id]}
                  onSetDefault={setDefault}
                  onToggleFavorite={toggleFavorite}
                  onToggleClosed={toggleClosed}
                  pending={pending}
                />
              ))}
            </ul>
          </SortableContext>
          <DragOverlay dropAnimation={null}>
            {activeProject ? (
              <div className="rounded-lg border border-indigo-300 bg-white p-4 shadow-lg opacity-90">
                <span className="font-mono text-sm text-indigo-600">{activeProject.key}</span>
                <h3 className="mt-1 font-semibold text-zinc-900">{activeProject.name}</h3>
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {open && <NewProjectModal hasProjects={projects.length > 0} onClose={() => setOpen(false)} />}
    </div>
  );
}
