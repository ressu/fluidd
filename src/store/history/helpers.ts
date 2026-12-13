import type { HistoryItem } from './types'

const INITIAL_LIST_WAIT_TIMEOUT_MS = 5000

let initialListPromise: Promise<unknown> | null = null

/**
 * Track the in-flight initial `server.history.list` request so `fetchMissingJobs`
 * can wait for it before querying individual jobs.
 */
export const trackInitialHistoryList = (request: Promise<unknown>): void => {
  const pending = request
    .catch(() => undefined)
    .finally(() => {
      if (initialListPromise === pending) {
        initialListPromise = null
      }
    })

  initialListPromise = pending
}

/**
 * Wait for any in-flight initial history list request to settle, up to `timeoutMs`.
 * On timeout, clears the tracked promise so subsequent calls do not wait again.
 */
export const awaitInitialHistoryList = async (
  timeoutMs = INITIAL_LIST_WAIT_TIMEOUT_MS
): Promise<void> => {
  const pending = initialListPromise
  if (!pending) {
    return
  }

  let timer: ReturnType<typeof setTimeout> | undefined

  try {
    await Promise.race([
      pending,
      new Promise<void>(resolve => {
        timer = setTimeout(() => {
          if (initialListPromise === pending) {
            initialListPromise = null
          }
          resolve()
        }, timeoutMs)
      })
    ])
  } finally {
    if (timer !== undefined) {
      clearTimeout(timer)
    }
  }
}

/**
 * Clear any tracked initial history list request (e.g. on store reset).
 */
export const resetInitialHistoryList = (): void => {
  initialListPromise = null
}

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
