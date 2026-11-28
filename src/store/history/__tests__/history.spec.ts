import { getUniquePrintableHistory, toHistoryItem } from '../helpers'
import { mutations } from '../mutations'
import { createState } from '../state'

const getStringArray = (v: string) => v.split(';').map(s => s.trim())

const makeJob = (
  jobId: string,
  filename: string,
  startTime: number,
  exists = true
): Moonraker.History.Job => ({
  job_id: jobId,
  filename,
  exists,
  end_time: startTime + 10,
  filament_used: 1,
  metadata: {
    modified: 100,
    size: 200,
    thumbnails: [{ relative_path: '.thumbs/cube.png', width: 32, height: 32, size: 120 }]
  },
  print_duration: 10,
  status: 'completed',
  start_time: startTime,
  total_duration: 10
})

describe('history store', () => {
  it('clears both legacy thumbnails and file_info thumbnail streams on setClearHistoryThumbnails', () => {
    const state = createState()
    const job = makeJob('j1', 'cube.bgcode', 100)
    state.jobs = [Object.freeze(job)]

    mutations.setUpdateFileInfo(state, {
      'cube.bgcode': {
        printable: true,
        format: 'bgcode',
        url: 'server/files/gcodes/cube.bgcode',
        content: [
          { kind: 'gcode', name: 'gcode', url: '?content=gcode' },
          {
            kind: 'thumbnail',
            name: 'thumbnail-32x32',
            width: 32,
            height: 32,
            size: 120,
            url: '?content=thumbnail-32x32'
          }
        ]
      }
    })

    mutations.setClearHistoryThumbnails(state, 'j1')

    expect(state.jobs[0].metadata.thumbnails).toEqual([])
    expect(state.fileInfo['cube.bgcode'].content).toEqual([
      { kind: 'gcode', name: 'gcode', url: '?content=gcode' }
    ])
  })

  it('attaches file_info in toHistoryItem, preserves cached item identity, and respects file_info.printable in getUniquePrintableHistory', () => {
    const state = createState()
    const jobA = Object.freeze(makeJob('j1', 'a.bgcode', 100, true))
    const jobB = Object.freeze(makeJob('j2', 'b.gcode', 200, false))

    mutations.setUpdateFileInfo(state, {
      'a.bgcode': { printable: false, reason: 'broken' },
      'b.gcode': { printable: true, format: 'gcode' }
    })

    const firstA = toHistoryItem(jobA, state.fileInfo[jobA.filename], getStringArray)
    const firstB = toHistoryItem(jobB, state.fileInfo[jobB.filename], getStringArray)
    const secondA = toHistoryItem(jobA, state.fileInfo[jobA.filename], getStringArray)
    const secondB = toHistoryItem(jobB, state.fileInfo[jobB.filename], getStringArray)

    expect(secondA).toBe(firstA)
    expect(secondB).toBe(firstB)
    expect(firstB.file_info?.printable).toBe(true)

    const unique = getUniquePrintableHistory([firstB, firstA], 3)

    expect(unique.map(j => j.filename)).toEqual(['b.gcode'])
  })
})
