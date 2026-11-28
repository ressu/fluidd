import {
  appendUrlParams,
  canPreviewFileGcode,
  getFileInfoStream,
  getFileInfoThumbnails,
  hasFileThumbnails,
  isFileInfoThumbnailStream,
  isFilePrintable,
  matchesAcceptedExtension,
  resolveFileInfoUrl,
  selectThumbnail,
  toFileInputAccept
} from '../file-info'

describe('matchesAcceptedExtension', () => {
  const accepted = ['.gcode', '.g', '.gcode.3mf', '.bgcode']

  it.each([
    ['cube.gcode', true],
    ['CUBE.GCODE', true],
    ['cube.gcode.3mf', true],
    ['cube.GCODE.3MF', true],
    ['cube.bgcode', true],
    ['cube.3mf', false],
    ['notes.txt', false]
  ])('returns %s -> %s', (filename, expected) => {
    expect(matchesAcceptedExtension(filename, accepted)).toBe(expected)
  })
})

describe('toFileInputAccept', () => {
  it('collapses multi-part extensions to their final suffix and deduplicates', () => {
    expect(toFileInputAccept(['.gcode', '.g', '.gcode.3mf', '.3mf', '.bgcode'])).toBe(
      '.gcode,.g,.3mf,.bgcode'
    )
  })
})

describe('file_info streams and thumbnails', () => {
  const fileInfo: Moonraker.Files.FileInfo = {
    printable: true,
    format: 'bgcode',
    url: 'server/files/gcodes/a%20b/cube.bgcode',
    content: [
      { kind: 'gcode', name: 'gcode', url: '?content=gcode' },
      { kind: 'original', name: 'original', url: '?content=original' },
      {
        kind: 'thumbnail',
        name: 'thumbnail-32x18',
        width: 32,
        height: 18,
        size: 500,
        url: '?content=thumbnail-32x18'
      },
      {
        kind: 'thumbnail',
        name: 'thumbnail-300x300',
        width: 300,
        height: 300,
        size: 400,
        url: '?content=thumbnail-300x300'
      }
    ]
  }

  it('filters thumbnail streams with isFileInfoThumbnailStream / getFileInfoThumbnails', () => {
    const thumbs = getFileInfoThumbnails(fileInfo)

    expect(thumbs).toHaveLength(2)
    expect(isFileInfoThumbnailStream(fileInfo.content![0])).toBe(false)
    expect(isFileInfoThumbnailStream(fileInfo.content![2])).toBe(true)
  })

  it('finds gcode and original streams', () => {
    expect(getFileInfoStream(fileInfo, 'gcode')?.url).toBe('?content=gcode')
    expect(getFileInfoStream(fileInfo, 'original')?.url).toBe('?content=original')
  })

  it('selects thumbnails by pixel area first, then size', () => {
    const thumbs = getFileInfoThumbnails(fileInfo)

    expect(selectThumbnail(thumbs, true)?.name).toBe('thumbnail-300x300')
    expect(selectThumbnail(thumbs, false)?.name).toBe('thumbnail-32x18')
    expect(selectThumbnail([], true)).toBeUndefined()

    const sameArea = [
      { width: 0, height: 0, size: 100 },
      { width: 0, height: 0, size: 500 }
    ]
    expect(selectThumbnail(sameArea, true)?.size).toBe(500)
    expect(selectThumbnail(sameArea, false)?.size).toBe(100)
  })

  it('checks hasFileThumbnails across file_info and legacy thumbnails', () => {
    expect(hasFileThumbnails({ file_info: fileInfo })).toBe(true)
    expect(
      hasFileThumbnails({
        thumbnails: [{ relative_path: 'a.png', width: 32, height: 32, size: 10 }]
      })
    ).toBe(true)
    expect(hasFileThumbnails({}, fileInfo)).toBe(true)
    expect(hasFileThumbnails({ thumbnails: [] })).toBe(false)
    expect(hasFileThumbnails(undefined)).toBe(false)
  })
})

describe('isFilePrintable & canPreviewFileGcode', () => {
  const accepted = ['.gcode', '.ufp']

  it('prefers file_info.printable when present in gcodes', () => {
    expect(
      isFilePrintable(
        { filename: 'broken.ufp', file_info: { printable: false, reason: 'bad' } },
        'gcodes',
        accepted
      )
    ).toBe(false)
    expect(
      isFilePrintable(
        { filename: 'cube.bgcode', file_info: { printable: true } },
        'gcodes',
        accepted
      )
    ).toBe(true)
  })

  it('falls back to extension list when file_info is absent', () => {
    expect(isFilePrintable({ filename: 'cube.gcode' }, 'gcodes', accepted)).toBe(true)
    expect(isFilePrintable({ filename: 'cube.bgcode' }, 'gcodes', accepted)).toBe(false)
    expect(isFilePrintable({ filename: 'cube.gcode' }, 'config', accepted)).toBe(false)
  })

  it('checks gcode preview eligibility from file_info stream or .gcode extension', () => {
    const printableBgcode: Moonraker.Files.FileInfo = {
      printable: true,
      content: [{ kind: 'gcode', name: 'gcode', url: '?content=gcode' }]
    }
    const nonPrintable: Moonraker.Files.FileInfo = {
      printable: false,
      content: [{ kind: 'original', name: 'original', url: '?content=original' }]
    }

    expect(
      canPreviewFileGcode(
        { filename: 'cube.bgcode', extension: '.bgcode', file_info: printableBgcode },
        'gcodes'
      )
    ).toBe(true)
    expect(
      canPreviewFileGcode(
        { filename: 'broken.bgcode', extension: '.bgcode', file_info: nonPrintable },
        'gcodes'
      )
    ).toBe(false)
    expect(canPreviewFileGcode({ filename: 'cube.gcode', extension: '.gcode' }, 'gcodes')).toBe(
      true
    )
    expect(canPreviewFileGcode({ filename: 'cube.ufp', extension: '.ufp' }, 'gcodes')).toBe(false)
    expect(canPreviewFileGcode({ filename: 'cube.gcode', extension: '.gcode' }, 'config')).toBe(
      false
    )
  })
})

describe('resolveFileInfoUrl & appendUrlParams', () => {
  it('resolves file and stream URLs preserving subpath deployments', () => {
    const info: Moonraker.Files.FileInfo = {
      printable: true,
      url: 'server/files/gcodes/a%20b/cube.bgcode'
    }

    expect(resolveFileInfoUrl('https://host/printer1', info, '?content=gcode')).toBe(
      'https://host/printer1/server/files/gcodes/a%20b/cube.bgcode?content=gcode'
    )

    expect(resolveFileInfoUrl('https://host/printer1/', info, '?content=thumbnail-32x18')).toBe(
      'https://host/printer1/server/files/gcodes/a%20b/cube.bgcode?content=thumbnail-32x18'
    )

    expect(resolveFileInfoUrl('', info, '?content=original')).toBe(
      '/server/files/gcodes/a%20b/cube.bgcode?content=original'
    )

    expect(resolveFileInfoUrl('https://host', { printable: false })).toBeUndefined()
  })

  it('appends query params safely whether ? is already present or not', () => {
    expect(appendUrlParams('https://host/file?content=gcode', { date: 123, token: 'abc' })).toBe(
      'https://host/file?content=gcode&date=123&token=abc'
    )

    expect(appendUrlParams('https://host/file', { date: 123, skip: undefined })).toBe(
      'https://host/file?date=123'
    )
  })
})
