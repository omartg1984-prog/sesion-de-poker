import { describe, expect, it } from 'vitest'
import { mismoConteo, sinFichas, teclear, type Conteo, type Tecla } from '../conteo'

const llaves = ['negra', 'roja']
const n = (x: number): Tecla => ({ tipo: 'numero', n: x })
const tocar = (teclas: Tecla[], fichas = {}) =>
  teclas.reduce<Conteo>((c, t) => teclear(c, t, llaves), { fichas, en: 0, nueva: true })

describe('el teclado del cash out', () => {
  it('la primera tecla reemplaza: un 4 nunca se vuelve 40', () => {
    expect(tocar([n(4)], { negra: 0 }).fichas).toEqual({ negra: 4 })
    expect(tocar([n(4)], { negra: 12 }).fichas).toEqual({ negra: 4 })
  })

  it('las que siguen se agregan', () => {
    expect(tocar([n(1), n(4)]).fichas).toEqual({ negra: 14 })
    expect(tocar([n(1), n(0)]).fichas).toEqual({ negra: 10 })
  })

  it('siguiente pasa de ficha y al final deja revisar', () => {
    const c = tocar([n(4), { tipo: 'siguiente' }, n(7), { tipo: 'siguiente' }])
    expect(c).toMatchObject({ fichas: { negra: 4, roja: 7 }, en: null })
    // Revisando, el teclado no mueve nada.
    expect(teclear(c, n(9), llaves)).toBe(c)
  })

  it('volver a una ficha y teclear la reemplaza', () => {
    const c = tocar([n(4), { tipo: 'siguiente' }, { tipo: 'ir', a: 0 }, n(5)])
    expect(c.fichas).toEqual({ negra: 5 })
  })

  it('borra, suma y resta sin bajar de cero', () => {
    expect(tocar([n(1), n(4), { tipo: 'borrar' }]).fichas).toEqual({ negra: 1 })
    expect(tocar([n(4), { tipo: 'sumar', n: 1 }]).fichas).toEqual({ negra: 5 })
    expect(tocar([{ tipo: 'sumar', n: -1 }]).fichas).toEqual({ negra: 0 })
  })

  it('no deja escribir cantidades imposibles', () => {
    expect(tocar([9, 9, 9, 9, 9].map(n)).fichas).toEqual({ negra: 9999 })
  })

  it('una ficha que no está es lo mismo que cero', () => {
    expect(mismoConteo({}, { negra: 0 })).toBe(true)
    expect(mismoConteo({ negra: 1 }, {})).toBe(false)
    expect(sinFichas({ negra: 0 })).toBe(true)
  })
})
