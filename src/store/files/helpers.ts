export const DEFAULT_GCODES_ACCEPTS = ['.gcode', '.g', '.gc', '.gco', '.ufp', '.nc']

export const getGcodesAccepts = (capabilities?: Moonraker.Server.Capabilities): string[] => {
  const formats = capabilities?.file_formats?.formats

  return formats?.length
    ? [...new Set(formats.flatMap(format => format.extensions))]
    : DEFAULT_GCODES_ACCEPTS
}
