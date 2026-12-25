export function chatHref(projectId: string, taskId?: string | null): string {
  return `/projects/${projectId}/chat${taskId ? `?task=${taskId}` : ""}`;
}
