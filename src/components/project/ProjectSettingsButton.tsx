"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { updateProject } from "@/lib/actions/projects";

export function ProjectSettingsButton({
  projectId,
  members,
  closed,
}: {
  projectId: string;
  members: string[];
  closed: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState(members.join("\n"));
  const [isClosed, setIsClosed] = useState(closed);
  const [pending, start] = useTransition();
  const router = useRouter();

  function save() {
    const names = Array.from(new Set(text.split(/[\n,]/).map((n) => n.trim()).filter(Boolean)));
    start(async () => {
      await updateProject(projectId, { members: names, closed: isClosed });
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <>
      <button onClick={() => setOpen(true)} className="hover:underline text-zinc-500">
        Settings
      </button>
      {open && (
        <div
          className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-900/40 p-4 sm:p-8"
          onClick={() => setOpen(false)}
        >
          <div
            className="w-full max-w-md space-y-4 rounded-lg border border-zinc-200 bg-white p-6 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h2 className="text-base font-semibold text-zinc-900">Board settings</h2>
            <div>
              <label className="text-xs text-zinc-500">Members (one per line)</label>
              <textarea
                value={text}
                onChange={(e) => setText(e.target.value)}
                rows={6}
                className="mt-1 w-full rounded border border-zinc-300 bg-white px-2 py-1 text-sm text-zinc-900"
              />
            </div>
            <label className="flex items-center gap-2 text-sm text-zinc-800">
              <input
                type="checkbox"
                checked={isClosed}
                onChange={(e) => setIsClosed(e.target.checked)}
                className="accent-indigo-600"
              />
              Closed (automation skips this board)
            </label>
            <div className="flex justify-end gap-3">
              <button
                onClick={() => setOpen(false)}
                disabled={pending}
                className="rounded px-3 py-2 text-sm text-zinc-700 hover:bg-zinc-100"
              >
                Cancel
              </button>
              <button
                onClick={save}
                disabled={pending}
                className="rounded bg-indigo-600 px-5 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
              >
                {pending ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
