import type { AppFile, AppFileWithMeta } from '@/store/files/types'

export interface JobQueueState {
  queueState: Moonraker.JobQueue.QueueState;
  queuedJobs: readonly Moonraker.JobQueue.QueuedJob[];
  fileInfo: Record<string, Readonly<Moonraker.Files.FileInfo>>;
}

export interface QueuedJobWithAppFile extends Moonraker.JobQueue.QueuedJob {
  file?: AppFile | AppFileWithMeta;
  file_info?: Moonraker.Files.FileInfo;
}
