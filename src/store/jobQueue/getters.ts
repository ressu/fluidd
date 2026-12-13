import type { GetterTree } from 'vuex'
import type { JobQueueState, QueuedJobWithAppFile } from './types'
import type { RootState } from '../types'
import getFilePaths from '@/util/get-file-paths'

import type { AppFile, AppFileWithMeta } from '@/store/files/types'

export const getters = {
  getQueuedJobsWithFiles: (state, getters, rootState, rootGetters) => {
    return state.queuedJobs.map((job): QueuedJobWithAppFile => {
      const { rootPath, filename } = getFilePaths(job.filename, 'gcodes')
      const file: AppFile | AppFileWithMeta | undefined = rootGetters['files/getFile'](rootPath, filename)

      return {
        ...job,
        file,
        file_info: state.fileInfo[job.filename] ?? file?.file_info
      }
    })
  },
} satisfies GetterTree<JobQueueState, RootState>
