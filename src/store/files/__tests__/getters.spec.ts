import { getGcodesAccepts } from '../helpers'

describe('files/helpers', () => {
  describe('getGcodesAccepts', () => {
    it('uses default gcodes extensions when file_formats capability is absent', () => {
      expect(getGcodesAccepts()).toEqual(['.gcode', '.g', '.gc', '.gco', '.ufp', '.nc'])
    })

    it('uses deduplicated extensions from file_formats capability when present', () => {
      const capabilities: Moonraker.Server.Capabilities = {
        file_formats: {
          version: 1,
          formats: [
            { name: 'gcode', extensions: ['.gcode', '.g'] },
            { name: 'gcode_3mf', extensions: ['.gcode.3mf'] },
            { name: 'bgcode', extensions: ['.bgcode', '.g'] }
          ]
        }
      }

      expect(getGcodesAccepts(capabilities)).toEqual(['.gcode', '.g', '.gcode.3mf', '.bgcode'])
    })
  })
})
