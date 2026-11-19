"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { TicketForm } from "./TicketForm";
import { CopyLinkButton } from "./CopyLinkButton";
import { CommentsSection } from "./CommentsSection";
import { listComments, type CommentItem } from "@/lib/actions/comments";
import type { Ticket } from "@/lib/db/schema";

type FieldValues = { phase: string[]; milestone: string[]; sprint: string[]; fixVersion: string[] };

export function TicketModal({
  mode,
  ticket,
  projectId,
  projectKey,
  statuses,
  fieldValues,
  allTickets,
  childTickets,
  defaultParentId,
  allTicketsForParent,
  onClose,
}: {
  mode: "create" | "edit";
  ticket: Ticket | null;
  projectId: string;
  projectKey: string;
  statuses: string[];
  fieldValues: FieldValues;
  allTickets?: Ticket[];
  childTickets?: Ticket[];
  defaultParentId?: string;
  allTicketsForParent?: Ticket[];
  onClose: () => void;
}) {
  const router = useRouter();
  const resolvedChildTickets = childTickets ?? (allTickets && ticket ? allTickets.filter((t) => t.parentId === ticket.id) : []);

  const ticketId = mode === "edit" ? ticket?.id : undefined;
  const [comments, setComments] = useState<CommentItem[] | null>(null);
  const loadComments = useCallback(() => {
    if (ticketId) listComments(ticketId).then(setComments);
  }, [ticketId]);
  useEffect(loadComments, [loadComments]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  // lock body scroll
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-zinc-900/40 p-4 sm:p-8"
      onClick={onClose}
    >
      <div
        className="relative flex max-h-[90vh] w-full max-w-5xl flex-col rounded-lg border border-zinc-200 bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex shrink-0 items-center justify-between rounded-t-lg border-b border-zinc-200 bg-white px-6 py-3">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-zinc-900">
              {mode === "create" ? "New Ticket" : "Edit "}
              {mode === "edit" && ticket && (
                <a
                  href={`/projects/${projectKey}/tickets/${ticket.key}`}
                  className="font-mono text-indigo-600 hover:underline"
                  onClick={(e) => e.stopPropagation()}
                >
                  {ticket.key}
                </a>
              )}
            </h2>
            {mode === "edit" && ticket && (
              <>
                <span className={`rounded px-2 py-0.5 text-xs font-medium text-white ${{
                  story: "bg-green-500",
                  bug: "bg-red-500",
                  task: "bg-blue-500",
                  epic: "bg-purple-500",
                }[ticket.type] ?? "bg-zinc-400"}`}>
                  {ticket.type}
                </span>
                <CopyLinkButton path={`/projects/${projectKey}/tickets/${ticket.key}`} />
              </>
            )}
          </div>
          <button
            onClick={onClose}
            className="rounded p-1 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto p-6">
          <TicketForm
            mode={mode}
            ticket={ticket}
            projectId={projectId}
            projectKey={projectKey}
            statuses={statuses}
            fieldValues={fieldValues}
            allTickets={allTickets}
            defaultParentId={defaultParentId}
            allTicketsForParent={allTicketsForParent}
            childTickets={resolvedChildTickets}
            onClose={onClose}
            onChanged={() => router.refresh()}
          />
          {mode === "edit" && ticket && comments && (
            <div className="mt-6">
              <CommentsSection
                projectKey={projectKey}
                ticketKey={ticket.key}
                ticketId={ticket.id}
                comments={comments}
                onChanged={loadComments}
              />
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
