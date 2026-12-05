import { z } from 'zod';

/** What the model returns: the scenario's files, plus a note for the log. */
export const FilesOutput = z.object({
  files: z.array(
    z.object({
      /** Path relative to the scenario folder, e.g. `scenario.yaml` or `locations/harbor.yaml`. */
      path: z.string(),
      content: z.string(),
    }),
  ),
  /** What the model did or changed, for the run log; not content. */
  notes: z.string(),
});
export type FilesOutput = z.infer<typeof FilesOutput>;
