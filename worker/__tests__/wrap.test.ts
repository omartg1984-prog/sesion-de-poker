import { describe, expect, it } from 'vitest'
import { calcularPosiciones } from '../posiciones'
import type { Env } from '../tipos'
import type { TablaPosiciones } from '../../src/lib/api'
import { armarWrap, cambiosDeLider, juntar, mensajeDelWrap, wrapListo } from '../../src/lib/wrap'

/*
 * La tabla se arma con el cálculo de verdad del servidor sobre una base de mentiras: si
 * un día cambia lo que manda, esto se entera.
 */
type Mesa = Record<string, [puso: number, saco: number, recompra?: number]>

async function tablaDe(mesas: Mesa[], puntos: string | null = null): Promise<TablaPosiciones> {
  const partidas = mesas.map((_, i) => ({
    id: `p${i}`,
    fecha: `2026-08-${String(i + 1).padStart(2, '0')}`,
    nombre: null,
    tipo: 'cash',
    torneo: null,
  }))
  const participaciones = mesas.flatMap((m, i) =>
    Object.entries(m).map(([u, [entrada, saco, recompra]]) => ({
      partida_id: `p${i}`,
      usuario_id: u,
      nombre: u,
      usuario: u,
      foto: null,
      entrada,
      recompras: JSON.stringify(recompra ? [{ dinero: recompra }] : []),
      fichas_final: JSON.stringify({ x: saco }),
      rebuys: 0,
      addons: 0,
      lugar: 0,
    })),
  )
  const contesta = (sql: string): unknown[] =>
    sql.includes('FROM participaciones')
      ? participaciones
      : sql.includes("estado = 'cerrada'")
        ? partidas
        : []
  const env = {
    DB: {
      prepare: (sql: string) => ({
        bind: () => ({
          all: async () => ({ results: contesta(sql) }),
          first: async () => ({ colores: JSON.stringify([{ key: 'x', value: 1 }]), puntos }),
        }),
      }),
    },
  } as unknown as Env
  return (await calcularPosiciones(env, 'l')) as TablaPosiciones
}

const carta = (t: TablaPosiciones, id: string) => armarWrap(t)?.cartas.find((c) => c.id === id)

describe('el wrap de la temporada', () => {
  const mesas: Mesa[] = [
    { Ana: [100, 0], Beto: [100, 250], Caro: [100, 50] },
    { Ana: [100, 0, 100], Beto: [100, 300], Caro: [100, 100] },
    { Ana: [100, 900], Beto: [400, 0], Caro: [400, 0] },
    { Beto: [100, 150], Caro: [100, 50] },
  ]

  it('cuenta lo que pasó', async () => {
    const t = await tablaDe(mesas)
    expect(carta(t, 'palazo')).toMatchObject({ gente: [{ nombre: 'Ana' }], cifra: { valor: 800 } })
    expect(carta(t, 'recompras')?.gente.map((p) => p.nombre)).toEqual(['Ana'])
    // Beto y Caro vinieron a las cuatro.
    expect(carta(t, 'fiel')?.gente).toHaveLength(2)
    // Ana tocó −300 y cerró en +500.
    expect(carta(t, 'remontada')).toMatchObject({ gente: [{ nombre: 'Ana' }], cifra: { valor: 800 } })
    expect(carta(t, 'cajero')?.gente[0].nombre).toBe('Caro')
  })

  it('el As es el campeón y va al último', async () => {
    const t = await tablaDe(mesas)
    const w = armarWrap(t)!
    expect(w.cartas.at(-1)).toMatchObject({ id: 'campeon', rango: 'A' })
    expect(w.cartas.at(-1)!.gente[0].nombre).toBe(w.resumen.podio[0].nombre)
  })

  it('no adelanta al campeón en la carta del dinero', async () => {
    const t = await tablaDe(mesas)
    const w = armarWrap(t)!
    const rey = w.cartas.find((c) => c.id === 'dinero')
    expect(rey?.gente[0].id).not.toBe(w.resumen.podio[0].id)
  })

  it('respeta el mínimo de noches para el podio', async () => {
    const t = await tablaDe(mesas, JSON.stringify({ pesosPorPunto: 100, minimoNoches: 4 }))
    const w = armarWrap(t)!
    expect(w.resumen.podio.map((p) => p.nombre)).not.toContain('Ana')
    expect(carta(t, 'dinero')?.gente[0].nombre).toBe('Ana')
  })

  it('con dos noches no hay temporada que contar', async () => {
    expect(armarWrap(await tablaDe(mesas.slice(0, 2)))).toBeNull()
  })

  it('no reparte las cartas que no dicen nada', async () => {
    const plana = Array.from({ length: 3 }, (): Mesa => ({ Ana: [100, 100], Beto: [100, 100] }))
    const ids = armarWrap(await tablaDe(plana))!.cartas.map((c) => c.id)
    for (const id of ['palazo', 'batacazo', 'recompras', 'racha', 'duelo', 'remontada', 'cajero'])
      expect(ids).not.toContain(id)
  })
})

describe('las cuentas chicas', () => {
  it('empatar arriba no es rebasar', () => {
    expect(cambiosDeLider([[10, 10, 10], [0, 10, 5]])).toBe(0)
    expect(cambiosDeLider([[10, 10, 30], [0, 20, 20]])).toBe(2)
  })

  it('junta nombres como se dicen', () => {
    expect(juntar(['A'])).toBe('A')
    expect(juntar(['A', 'B', 'C'])).toBe('A, B y C')
    expect(juntar(['A', 'B', 'C', 'D'])).toBe('A, B y 2 más')
  })

  it('el mensaje lleva el link al final', () => {
    expect(mensajeDelWrap('Los Viernes', 'Clausura', 'https://x/?wrap=1')).toMatch(
      /Clausura, Los Viernes[^]*\nhttps:\/\/x\/\?wrap=1$/,
    )
  })

  it('se abre una semana antes del cierre', () => {
    const t = { id: 't', nombre: '', desde: '2026-07-01', hasta: '2026-12-31' as string | null }
    expect(wrapListo(t, '2026-12-23')).toBe(false)
    expect(wrapListo(t, '2026-12-30')).toBe(true)
    expect(wrapListo({ ...t, hasta: null }, '2026-12-30')).toBe(false)
    expect(wrapListo(null, '2026-12-30')).toBe(true)
  })
})
