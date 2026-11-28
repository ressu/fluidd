import { matchesAcceptedExtension, toFileInputAccept } from '../file-info'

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
