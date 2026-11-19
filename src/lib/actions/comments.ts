"use server";
import { db, schema } from "@/lib/db/client";
import { and, asc, eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { uid } from "@/lib/utils";
import { getJiraConfig } from "@/lib/db/schema";
import { getProjectByKey } from "./projects";
import {
  addJiraComment,
  updateJiraComment,
  deleteJiraComment,
  type JiraCredentials,
} from "@/lib/jira/client";
import { markdownToAdf } from "@/lib/jira/markdown-to-adf";

export type CommentItem = {
  id: string;
  body: string;
  createdAt: Date;
  updatedAt: Date | null;
};

const Target = z.object({
  projectKey: z.string(),
  ticketKey: z.string(),
  ticketId: z.string(),
});
const Body = z.string().trim().min(1);

async function resolve(input: z.infer<typeof Target>) {
  const project = await getProjectByKey(input.projectKey);
  if (!project) throw new Error("Project not found");
  const jira = getJiraConfig(project);
  const creds: JiraCredentials | null = jira
    ? { baseUrl: jira.baseUrl, email: jira.email, apiToken: jira.apiToken }
    : null;
  return creds;
}

function refresh(input: z.infer<typeof Target>) {
  revalidatePath(`/projects/${input.projectKey}/tickets/${input.ticketKey}`);
}

export async function listComments(ticketId: string): Promise<CommentItem[]> {
  const rows = await db
    .select()
    .from(schema.comments)
    .where(eq(schema.comments.ticketId, ticketId))
    .orderBy(asc(schema.comments.createdAt));
  return rows.map((r) => ({
    id: r.id,
    body: r.body,
    createdAt: r.createdAt,
    updatedAt: r.updatedAt,
  }));
}

export async function addComment(input: z.infer<typeof Target> & { body: string }) {
  const target = Target.parse(input);
  const body = Body.parse(input.body);
  const creds = await resolve(target);
  if (creds) {
    await addJiraComment(creds, target.ticketKey, markdownToAdf(body));
  } else {
    await db.insert(schema.comments).values({ id: uid(), ticketId: target.ticketId, body });
  }
  refresh(target);
}

export async function updateComment(
  input: z.infer<typeof Target> & { commentId: string; body: string }
) {
  const target = Target.parse(input);
  const body = Body.parse(input.body);
  const creds = await resolve(target);
  if (creds) {
    await updateJiraComment(creds, target.ticketKey, input.commentId, markdownToAdf(body));
  } else {
    await db
      .update(schema.comments)
      .set({ body, updatedAt: new Date() })
      .where(and(eq(schema.comments.id, input.commentId), eq(schema.comments.ticketId, target.ticketId)));
  }
  refresh(target);
}

export async function deleteComment(input: z.infer<typeof Target> & { commentId: string }) {
  const target = Target.parse(input);
  const creds = await resolve(target);
  if (creds) {
    await deleteJiraComment(creds, target.ticketKey, input.commentId);
  } else {
    await db.delete(schema.comments).where(and(eq(schema.comments.id, input.commentId), eq(schema.comments.ticketId, target.ticketId)));
  }
  refresh(target);
}
