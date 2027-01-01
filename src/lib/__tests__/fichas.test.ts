import { describe, expect, it } from 'vitest'
import { deMayorAMenor } from '../fichas'

const f = (key: string, value: number) => ({ key, label: key, color: '#fff', value, inventory: 10 })
const llaves = (x: { key: string }[]) => x.map((c) => c.key)

describe('el orden de las fichas al contarlas', () => {
  const liga = [f('blanca', 1), f('negra', 100), f('roja', 5), f('verde', 25)]

  it('va de la que más vale a la que menos, sin tocar la lista', () => {
    expect(llaves(deMayorAMenor(liga))).toEqual(['negra', 'verde', 'roja', 'blanca'])
    expect(llaves(liga)[0]).toBe('blanca')
  })

  it('manda lo que valen esa noche', () => {
    expect(llaves(deMayorAMenor(liga, { blanca: 500 }))[0]).toBe('blanca')
  })
})
