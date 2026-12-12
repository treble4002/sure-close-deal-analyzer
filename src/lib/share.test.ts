import { describe, expect, it } from 'vitest'
import { sanitizeDeal } from './deal'
import { decodeDeal, encodeDeal } from './share'
import { auburnDuplex, tenUnitExample } from './presets'

describe('share links', () => {
  it('round-trips a deal, including the offer and a name with punctuation', () => {
    const deal = sanitizeDeal({
      ...auburnDuplex(),
      name: "Bert & Lauren's duplex",
      yearBuilt: 1978,
      rentMode: 'perUnit',
      unitRents: [
        { inPlace: 1400, market: 1600 },
        { inPlace: 1500, market: 1700 },
      ],
    })
    const restored = decodeDeal(encodeDeal(deal))
    expect(restored).toEqual(deal)
    expect(restored?.offerPrice).toBe(315_000)
  })

  it('rejects a link that is not a deal', () => {
    expect(decodeDeal('not a deal')).toBeNull()
    expect(decodeDeal('')).toBeNull()
  })

  it('keeps the 10-unit offer on the far side of the link', () => {
    const deal = { ...tenUnitExample(), offerPrice: 1_200_000 }
    const restored = decodeDeal(encodeDeal(deal))
    expect(restored?.offerPrice).toBe(1_200_000)
    expect(restored?.askingPrice).toBe(1_400_000)
    expect(restored?.avgInPlaceRent).toBe(1340)
  })
})
