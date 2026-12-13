import type { MutationTree } from 'vuex'
import type { JobQueueState } from './types'
import { createState } from './state'

export const mutations = {
  setReset (state) {
    Object.assign(state, createState())
  },

  setQueueState (state, payload: Moonraker.JobQueue.QueueState) {
    state.queueState = payload
  },

  setQueuedJobs (state, payload: Moonraker.JobQueue.QueuedJob[]) {
    state.queuedJobs = Object.freeze(payload || [])
  },

  setFileInfo (state, payload: Moonraker.Files.FileInfoMap | undefined) {
    const fileInfo: Record<string, Readonly<Moonraker.Files.FileInfo>> = {}

    if (payload) {
      for (const [filename, info] of Object.entries(payload)) {
        fileInfo[filename] = Object.freeze(info)
      }
    }

    state.fileInfo = Object.freeze(fileInfo)
  }
} satisfies MutationTree<JobQueueState>
