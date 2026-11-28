import type { HistoryItem } from './types'

interface CachedHistoryItem {
  fileInfo: Moonraker.Files.FileInfo | undefined;
  item: HistoryItem;
}

const historyItemCache = new WeakMap<Moonraker.History.Job, CachedHistoryItem>()

export const toHistoryItem = (
  job: Moonraker.History.Job,
  fileInfo: Moonraker.Files.FileInfo | undefined,
  getStringArray: (value: string) => string[]
): HistoryItem => {
  const cached = historyItemCache.get(job)

  if (cached && cached.fileInfo === fileInfo) {
    return cached.item
  }

  const { metadata, ...restOfJob } = job
  const { filament_name, filament_type, ...restOfMetadata } = metadata

  const item: HistoryItem = {
    ...restOfJob,
    metadata: restOfMetadata
  }

  if (fileInfo) {
    item.file_info = fileInfo
  }

  if (filament_name != null) {
    item.metadata.filament_name = getStringArray(filament_name)
  }

  if (filament_type != null) {
    item.metadata.filament_type = getStringArray(filament_type)
  }

  Object.freeze(item.metadata)
  Object.freeze(item)
  historyItemCache.set(job, { fileInfo, item })

  return item
}

export const getUniquePrintableHistory = (
  history: readonly HistoryItem[],
  limit = 3
): HistoryItem[] => {
  const jobs: HistoryItem[] = []

  // Go through each item and;
  // - Only show items that can still be printed
  // - Don't allow dupes
  // - Respect the limit
  for (const job of history) {
    const printable = job.file_info != null ? job.file_info.printable : job.exists

    if (printable) {
      const dupe = jobs.some(j => job.filename === j.filename)
      if (!dupe) {
        jobs.push(job)
      }
      if (jobs.length === limit) break
    }
  }

  return jobs
}
