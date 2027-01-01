import { count, num } from './money'
import type { Chips } from '../store/types'

/*
 * Las cuentas del cash out: qué pasa al apretar cada tecla y qué se queda a medias.
 *
 * Aparte de la pantalla porque aquí un error cuesta dinero: un 4 que se vuelve 40 es la
 * noche entera sin cuadrar.
 */

export interface Conteo {
  fichas: Chips
  /** Qué ficha se está contando. null = ya se acabó y se está revisando. */
  en: number | null
  /** La casilla se acaba de tocar: la primera tecla reemplaza lo que había. */
  nueva: boolean
}

export type Tecla =
  | { tipo: 'numero'; n: number }
  | { tipo: 'borrar' }
  | { tipo: 'sumar'; n: 1 | -1 }
  | { tipo: 'siguiente' }
  | { tipo: 'ir'; a: number | null }

/** Nadie tiene diez mil fichas de un color enfrente. */
const TOPE = 9999

export function teclear(c: Conteo, t: Tecla, llaves: string[]): Conteo {
  if (t.tipo === 'ir') return { ...c, en: t.a, nueva: true }
  if (c.en === null) return c
  if (t.tipo === 'siguiente')
    return { ...c, en: c.en + 1 < llaves.length ? c.en + 1 : null, nueva: true }

  const llave = llaves[c.en]
  const hay = count(c.fichas[llave])
  const poner = (n: number, nueva: boolean): Conteo =>
    n > TOPE ? c : { ...c, nueva, fichas: { ...c.fichas, [llave]: Math.max(0, n) } }

  switch (t.tipo) {
    case 'numero':
      return poner(c.nueva ? t.n : hay * 10 + t.n, false)
    case 'borrar':
      return poner(Math.floor(hay / 10), false)
    case 'sumar':
      return poner(hay + t.n, true)
  }
}

export const sinFichas = (f: Chips) => Object.values(f).every((n) => !num(n))

export const mismoConteo = (a: Chips, b: Chips) =>
  [...new Set([...Object.keys(a), ...Object.keys(b)])].every((k) => count(a[k]) === count(b[k]))

/* ------------------------------------------------------------------ a medias */

/*
 * El conteo que se dejó a la mitad se queda en el teléfono: contar y que entre una
 * llamada pasa todas las noches. Se guarda con lo que decía el servidor al empezar; si
 * mientras tanto alguien más las contó, lo de aquí ya es viejo y se tira.
 */
const llaveDe = (id: string) => `onlycards_conteo_${id}`

export function guardarBorrador(id: string, base: Chips, fichas: Chips) {
  try {
    if (mismoConteo(base, fichas)) sessionStorage.removeItem(llaveDe(id))
    else sessionStorage.setItem(llaveDe(id), JSON.stringify({ base, fichas }))
  } catch {
    /* sin dónde guardarlo, vale mientras la pantalla siga abierta */
  }
}

export function olvidarBorrador(id: string) {
  try {
    sessionStorage.removeItem(llaveDe(id))
  } catch {
    /* da igual */
  }
}

export function leerBorrador(id: string, base: Chips): Chips | null {
  try {
    const crudo = sessionStorage.getItem(llaveDe(id))
    if (!crudo) return null
    const b = JSON.parse(crudo) as { base: Chips; fichas: Chips }
    return mismoConteo(b.base, base) ? b.fichas : null
  } catch {
    return null
  }
}
