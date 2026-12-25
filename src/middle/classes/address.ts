export const CLASSES_PATH = "/classes";

export function classPath(classId: string): string {
  return `${CLASSES_PATH}/${classId}`;
}

export function classProjectPath(classId: string, projectId: string): string {
  return `${classPath(classId)}/projects/${projectId}`;
}
