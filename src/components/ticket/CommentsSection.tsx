"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addComment, updateComment, deleteComment, type CommentItem } from "@/lib/actions/comments";
import { MarkdownEditor } from "./MarkdownEditor";
import { MarkdownPreview, PROSE_CLASSES } from "./MarkdownPreview";
import { pasteImageAsMarkdown } from "./pasteImage";

type Target = { projectKey: string; ticketKey: string; ticketId: string };

const btn = "rounded px-3 py-1 text-xs font-medium disabled:opacity-50";

function Composer({
  initial,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initial: string;
  submitLabel: string;
  pending: boolean;
  onSubmit: (body: string) => void;
  onCancel?: () => void;
}) {
  const [body, setBody] = useState(initial);
  const [mode, setMode] = useState<"edit" | "preview">("edit");
  const empty = !body.trim();

  return (
    <div className="flex flex-col gap-2">
      <div className="flex gap-1">
        {(["edit", "preview"] as const).map((m) => (
          <button
            key={m}
            type="button"
            onClick={() => setMode(m)}
            className={`rounded px-2 py-1 text-xs capitalize ${mode === m ? "bg-zinc-200 font-medium text-zinc-900" : "text-zinc-500 hover:bg-zinc-100"}`}
          >
            {m}
          </button>
        ))}
      </div>
      {mode === "edit" ? (
        <MarkdownEditor
          value={body}
          onChange={setBody}
          onPaste={(e) => pasteImageAsMarkdown(e, body, setBody)}
          rows={5}
          placeholder="Write a comment. Markdown supported. Paste image to embed."
        />
      ) : (
        <div className={`min-h-[100px] rounded border border-zinc-200 bg-white px-3 py-3 ${PROSE_CLASSES}`}>
          {empty ? <span className="italic text-zinc-500">Nothing to preview.</span> : <MarkdownPreview>{body}</MarkdownPreview>}
        </div>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          disabled={empty || pending}
          onClick={() => onSubmit(body)}
          className={`${btn} bg-indigo-600 text-white hover:bg-indigo-700`}
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button type="button" onClick={onCancel} className={`${btn} text-zinc-600 hover:bg-zinc-100`}>
            Cancel
          </button>
        )}
      </div>
    </div>
  );
}

export function CommentsSection({
  comments,
  onChanged,
  ...target
}: Target & { comments: CommentItem[]; onChanged?: () => void }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [composerKey, setComposerKey] = useState(0);
  const [error, setError] = useState<string | null>(null);

  function run(fn: () => Promise<void>, after?: () => void) {
    setError(null);
    start(async () => {
      try {
        await fn();
        after?.();
        router.refresh();
        onChanged?.();
      } catch (e) {
        setError(e instanceof Error ? e.message : "Something went wrong");
      }
    });
  }

  return (
    <div className="border-t border-zinc-200 pt-4">
      <h3 className="mb-3 text-sm font-semibold text-zinc-700">Comments ({comments.length})</h3>
      <div className="mb-4 flex flex-col gap-3">
        {comments.map((c) => (
          <div key={c.id} className="rounded border border-zinc-200 bg-zinc-50 px-4 py-3">
            {editingId === c.id ? (
              <Composer
                initial={c.body}
                submitLabel="Save"
                pending={pending}
                onCancel={() => setEditingId(null)}
                onSubmit={(body) =>
                  run(() => updateComment({ ...target, commentId: c.id, body }), () => setEditingId(null))
                }
              />
            ) : (
              <>
                <div className="mb-1 flex items-center gap-3 text-xs text-zinc-500">
                  <span>
                    {new Date(c.createdAt).toLocaleString()}
                    {c.updatedAt && " (edited)"}
                  </span>
                  <button type="button" onClick={() => setEditingId(c.id)} className="hover:text-indigo-600">
                    Edit
                  </button>
                  <button
                    type="button"
                    disabled={pending}
                    onClick={() => {
                      if (confirm("Delete this comment?")) run(() => deleteComment({ ...target, commentId: c.id }));
                    }}
                    className="hover:text-red-600"
                  >
                    Delete
                  </button>
                </div>
                <div className={PROSE_CLASSES}>
                  <MarkdownPreview>{c.body}</MarkdownPreview>
                </div>
              </>
            )}
          </div>
        ))}
      </div>
      <Composer
        key={composerKey}
        initial=""
        submitLabel="Comment"
        pending={pending}
        onSubmit={(body) => run(() => addComment({ ...target, body }), () => setComposerKey((k) => k + 1))}
      />
      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  );
}
