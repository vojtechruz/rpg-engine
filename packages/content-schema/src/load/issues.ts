import * as z from 'zod';

export type IssueLevel = 'error' | 'warning';

/** One validation problem with the content, addressed by a human-readable path. */
export interface Issue {
  level: IssueLevel;
  /** Where: `file` is the content file, `path` the location inside it (dot-separated). */
  file: string;
  path: string;
  message: string;
}

export function zodIssues(file: string, error: z.ZodError): Issue[] {
  return error.issues.map((i) => ({
    level: 'error',
    file,
    path: i.path.map(String).join('.'),
    message: i.message,
  }));
}

export function hasErrors(issues: Issue[]): boolean {
  return issues.some((i) => i.level === 'error');
}

export function formatIssue(i: Issue): string {
  const where = i.path ? `${i.file} › ${i.path}` : i.file;
  return `${i.level === 'error' ? 'ERROR' : 'warn '} ${where}: ${i.message}`;
}
