import { describe, expect, it } from 'vitest'
import { linkify } from '../src/views/linkify.ts'

describe('linkify', () => {
  it('links the first whole word only', () => {
    expect(linkify('Kessran ships left Kessra. Kessra burned.', 'Kessra', 'e-1'))
      .toBe('Kessran ships left [Kessra](world:e-1). Kessra burned.')
  })
  it('leaves existing links, images, code and addresses alone', () => {
    const md = [
      '[old Kessra](world:e-2) `Kessra` ![Kessra](a.png) <https://x.test/Kessra> https://x.test/Kessra',
      '```', 'Kessra', '```', 'Then Kessra.',
    ].join('\n')
    expect(linkify(md, 'Kessra', 'e-1')).toBe(md.replace('Then Kessra.', 'Then [Kessra](world:e-1).'))
  })
  it('returns null when every mention is protected', () => {
    expect(linkify('[Kessra](world:e-1) and ``a ` Kessra``', 'Kessra', 'e-1')).toBeNull()
    expect(linkify('~~~\nKessra', 'Kessra', 'e-1')).toBeNull()
  })
  it('handles accents, punctuation and markdown escapes', () => {
    expect(linkify('Éa-Kessrá fell', 'Kessrá', 'e-1')).toBe('Éa-[Kessrá](world:e-1) fell')
    expect(linkify('the ship X\\-9 (Mk. 2) docked', 'X-9 (Mk. 2)', 'e-3')).toBe('the ship [X\\-9 (Mk. 2)](world:e-3) docked')
    expect(linkify('Kessrái', 'Kessrá', 'e-1')).toBeNull()
  })
})
