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
