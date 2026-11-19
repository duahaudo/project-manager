"use client";
import { useRouter } from "next/navigation";
import { TicketForm } from "./TicketForm";
import { CommentsSection } from "./CommentsSection";
import type { CommentItem } from "@/lib/actions/comments";
import type { Ticket } from "@/lib/db/schema";

type FieldValues = { phase: string[]; milestone: string[]; sprint: string[]; fixVersion: string[] };

export function TicketDetailClient({
  ticket,
  projectId,
  projectKey,
  statuses,
  fieldValues,
  allTickets,
  parentTicket,
  childTickets,
  disableTypeChange,
  allTicketsForParent,
  comments,
}: {
  ticket: Ticket;
  projectId: string;
  projectKey: string;
  statuses: string[];
  fieldValues: FieldValues;
  allTickets: Ticket[];
  parentTicket: Ticket | null;
  childTickets: Ticket[];
  disableTypeChange?: boolean;
  allTicketsForParent: Ticket[];
  comments: CommentItem[];
}) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-6">
      <TicketForm
        mode="edit"
        ticket={ticket}
        projectId={projectId}
        projectKey={projectKey}
        statuses={statuses}
        fieldValues={fieldValues}
        allTickets={allTickets}
        parentTicket={parentTicket}
        childTickets={childTickets}
        disableTypeChange={disableTypeChange}
        allTicketsForParent={allTicketsForParent}
        onClose={() => router.back()}
        onSaved={() => router.refresh()}
      />
      <CommentsSection
        projectKey={projectKey}
        ticketKey={ticket.key}
        ticketId={ticket.id}
        comments={comments}
      />
    </div>
  );
}
