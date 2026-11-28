export const matchesAcceptedExtension = (
  filename: string,
  acceptedExtensions: readonly string[]
): boolean => {
  const lower = filename.toLowerCase()

  return acceptedExtensions.some(ext => lower.endsWith(ext.toLowerCase()))
}

export const toFileInputAccept = (extensions: readonly string[]): string => {
  const acceptSet = new Set<string>()

  for (const ext of extensions) {
    const lastDot = ext.lastIndexOf('.')

    acceptSet.add(lastDot > 0 ? ext.substring(lastDot) : ext)
  }

  return [...acceptSet].join(',')
}

export const isFileInfoThumbnailStream = (
  stream: Moonraker.Files.FileInfoStream
): stream is Moonraker.Files.FileInfoThumbnailStream => {
  return (
    stream.kind === 'thumbnail' &&
    typeof stream.width === 'number' &&
    typeof stream.height === 'number' &&
    typeof stream.size === 'number'
  )
}

export const getFileInfoThumbnails = (
  fileInfo?: Moonraker.Files.FileInfo
): Moonraker.Files.FileInfoThumbnailStream[] => {
  return (fileInfo?.content ?? []).filter(isFileInfoThumbnailStream)
}

export const getFileInfoStream = (
  fileInfo: Moonraker.Files.FileInfo | undefined,
  kind: 'gcode' | 'original'
): Moonraker.Files.FileInfoStream | undefined => {
  return fileInfo?.content?.find(stream => stream.kind === kind)
}

export const selectThumbnail = <T extends { width: number; height: number; size: number }>(
  thumbnails: readonly T[],
  large: boolean
): T | undefined => {
  if (thumbnails.length === 0) {
    return undefined
  }

  return thumbnails.reduce((best, candidate) => {
    const bestArea = best.width * best.height
    const candidateArea = candidate.width * candidate.height

    if (bestArea !== candidateArea) {
      return candidateArea > bestArea === large ? candidate : best
    }

    return candidate.size > best.size === large ? candidate : best
  })
}

export const hasFileThumbnails = (
  file?: { thumbnails?: readonly unknown[]; file_info?: Moonraker.Files.FileInfo },
  fileInfo?: Moonraker.Files.FileInfo
): boolean => {
  const effectiveInfo = fileInfo ?? file?.file_info

  if (getFileInfoThumbnails(effectiveInfo).length > 0) {
    return true
  }

  return (file?.thumbnails?.length ?? 0) > 0
}

export const isFilePrintable = (
  file: { filename: string; file_info?: Moonraker.Files.FileInfo },
  root: string,
  acceptedExtensions: readonly string[]
): boolean => {
  if (root !== 'gcodes') {
    return false
  }

  if (file.file_info != null) {
    return file.file_info.printable
  }

  return matchesAcceptedExtension(file.filename, acceptedExtensions)
}

export const canPreviewFileGcode = (
  file: { filename: string; extension: string; file_info?: Moonraker.Files.FileInfo },
  root: string
): boolean => {
  if (root !== 'gcodes') {
    return false
  }

  if (file.file_info != null) {
    return file.file_info.printable && getFileInfoStream(file.file_info, 'gcode') != null
  }

  return file.extension === '.gcode'
}

export const resolveFileInfoUrl = (
  apiUrl: string,
  fileInfo: Moonraker.Files.FileInfo,
  streamUrl?: string
): string | undefined => {
  if (!fileInfo.url) {
    return undefined
  }

  const originBase = typeof location !== 'undefined' ? location.href : 'http://localhost/'
  const isAbsoluteFileUrl = /^[a-z][a-z\d+\-.]*:/i.test(fileInfo.url)
  const hasScheme = /^[a-z][a-z\d+\-.]*:/i.test(apiUrl)

  const baseUrl = apiUrl
    ? hasScheme
      ? apiUrl.endsWith('/')
        ? apiUrl
        : `${apiUrl}/`
      : new URL(apiUrl.endsWith('/') ? apiUrl : `${apiUrl}/`, originBase).href
    : originBase

  const fileUrl = new URL(fileInfo.url, baseUrl)
  const resolved = streamUrl ? new URL(streamUrl, fileUrl) : fileUrl

  return hasScheme || isAbsoluteFileUrl
    ? resolved.href
    : `${resolved.pathname}${resolved.search}${resolved.hash}`
}

export const appendUrlParams = (
  url: string,
  params: Record<string, string | number | undefined>
): string => {
  const hashIndex = url.indexOf('#')
  const base = hashIndex >= 0 ? url.slice(0, hashIndex) : url
  const hash = hashIndex >= 0 ? url.slice(hashIndex) : ''

  let result = base

  for (const [key, value] of Object.entries(params)) {
    if (value === undefined) {
      continue
    }

    const separator = result.includes('?') ? '&' : '?'

    result = `${result}${separator}${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`
  }

  return `${result}${hash}`
}
