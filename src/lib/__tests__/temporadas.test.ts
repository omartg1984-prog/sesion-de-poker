import { describe, expect, it } from 'vitest'
import {
  agruparPorTemporada,
  cierreDe,
  cuandoCorre,
  diaCorto,
  diaSiguiente,
  nombreSiguiente,
  semestreDe,
} from '../temporadas'

/*
 * Las fechas de una temporada.
 *
 * El semestre que se propone al crear una es lo que decide, en la práctica, en qué
 * campeonato va a caer cada noche: si julio se fuera al semestre de enero, la mitad de
 * la liga contaría donde no es.
 */

describe('el semestre que se propone', () => {
  it('de julio a diciembre es el segundo', () => {
    expect(semestreDe('2026-11-06')).toEqual({
      nombre: '2026 · Jul–Dic',
      desde: '2026-07-01',
      hasta: '2026-12-31',
    })
  })

  it('de enero a junio es el primero', () => {
    expect(semestreDe('2026-03-01')).toEqual({
      nombre: '2026 · Ene–Jun',
      desde: '2026-01-01',
      hasta: '2026-06-30',
    })
  })

  it('y el corte cae entre el 30 de junio y el 1 de julio', () => {
    expect(semestreDe('2026-06-30').nombre).toBe('2026 · Ene–Jun')
    expect(semestreDe('2026-07-01').nombre).toBe('2026 · Jul–Dic')
  })

  it('cada año el suyo', () => {
    expect(semestreDe('2027-08-15').desde).toBe('2027-07-01')
  })
})

describe('cómo se lee de cuándo a cuándo corre', () => {
  it('con cierre, los dos extremos', () => {
    expect(cuandoCorre({ id: 'x', nombre: 'x', desde: '2026-07-01', hasta: '2026-12-31' })).toBe(
      '1 jul 2026 — 31 dic 2026',
    )
  })

  it('sin cierre, que sigue corriendo', () => {
    expect(cuandoCorre({ id: 'x', nombre: 'x', desde: '2026-07-01', hasta: null })).toBe(
      'Desde el 1 jul 2026 · sigue corriendo',
    )
  })

  /* Las fechas se parten a mano en vez de dárselas a Date: '2026-07-01' se lee como
     medianoche UTC y en México eso es todavía el 30 de junio. */
  it('no se recorre un día por la zona horaria', () => {
    expect(diaCorto('2026-07-01')).toContain('1 jul')
    expect(diaCorto('2026-01-01')).toContain('1 ene')
  })
})

const ap = { id: 'a', nombre: 'Apertura 2026', desde: '2026-07-01', hasta: '2026-12-29' as string | null }
const cl = { id: 'c', nombre: 'Clausura 2027', desde: '2026-12-30', hasta: null }
const noche = (fecha: string, estado = 'cerrada') => ({ fecha, estado })

describe('las partidas por temporada', () => {
  it('pone cada noche en la suya, la más nueva primero', () => {
    const g = agruparPorTemporada(
      [noche('2027-01-08'), noche('2026-12-29'), noche('2026-07-01'), noche('2026-06-30')],
      [cl, ap],
      '2027-01-10',
    )
    expect(g.map((x) => [x.temporada?.id ?? null, x.partidas.length, x.enCurso])).toEqual([
      ['c', 1, true],
      ['a', 2, false],
      [null, 1, false],
    ])
  })

  it('la que corre sale aunque esté vacía', () => {
    const g = agruparPorTemporada([noche('2026-12-29')], [cl, ap], '2027-01-01')
    expect(g.map((x) => x.temporada?.id)).toEqual(['c', 'a'])
  })
})

describe('cerrar una temporada', () => {
  const abierta = { ...ap, hasta: null }

  it('se cierra con la última noche jugada y propone la que sigue', () => {
    const c = cierreDe(abierta, [noche('2026-12-20'), noche('2026-12-29')], [abierta], '2027-01-01')
    expect(c).toMatchObject({
      hasta: '2026-12-29',
      noches: 2,
      abiertas: 0,
      siguiente: { nombre: 'Clausura 2027', desde: '2026-12-30' },
    })
  })

  it('avisa de las que siguen abiertas y de las que ya están programadas', () => {
    const c = cierreDe(
      abierta,
      [noche('2026-12-20', 'abierta'), noche('2027-01-15', 'abierta')],
      [abierta],
      '2027-01-01',
    )
    expect(c).toMatchObject({ hasta: '2026-12-20', abiertas: 1, despues: 1 })
  })

  it('no hay nada que cerrar si ya cerró, si no ha empezado o si no tiene noches', () => {
    expect(cierreDe(ap, [noche('2026-12-20')], [ap], '2027-01-01')).toBeNull()
    expect(cierreDe(cl, [], [cl, ap], '2027-01-01')).toBeNull()
    expect(cierreDe(ap, [noche('2026-12-29')], [ap], '2026-12-29')).toBeNull()
  })

  it('no propone otra si la que sigue ya existe', () => {
    const t = { ...ap, hasta: '2026-12-31' }
    const c = cierreDe(t, [noche('2026-12-20')], [{ ...cl, desde: '2027-01-01' }, t], '2026-12-30')
    expect(c?.siguiente).toBeNull()
  })

  it('sabe qué día y qué torneo siguen', () => {
    expect(diaSiguiente('2026-12-31')).toBe('2027-01-01')
    expect(nombreSiguiente('Clausura 2027', '2027-07-01')).toBe('Apertura 2027')
    expect(nombreSiguiente('La primera', '2027-01-01')).toBe('2027 · Ene–Jun')
  })
})
