import { describe, expect, it } from 'vitest'
import {
  cuantasMesas,
  guardarSorteo,
  hayCuentas,
  leerSorteo,
  loQueTrae,
  MINIMO_PARA_MESAS,
  repartirAlAzar,
  repartirParejo,
  revolver,
  SORTEO_VACIO,
  topeDeMesas,
} from '../mesas'

/*
 * El sorteo de las mesas.
 *
 * Lo que de verdad importa aquí son tres cosas, y son las tres que se discuten en la
 * mesa: que nadie se quede fuera ni salga dos veces, que las mesas queden del mismo
 * tamaño, y que en el reparto parejo el dinero no se vaya todo a una.
 */

/** Un azar de mentiras, para que el reparto sea el mismo en cada corrida. */
const azarFijo = (valores: number[]) => {
  let i = 0
  return () => valores[i++ % valores.length]
}

const gente = (cuantos: number) => Array.from({ length: cuantos }, (_, i) => `j${i + 1}`)

describe('cuántas mesas', () => {
  it('abajo del mínimo se juega en una', () => {
    expect(cuantasMesas(6)).toBe(1)
    expect(cuantasMesas(MINIMO_PARA_MESAS - 1)).toBe(1)
  })

  it('de ocho para arriba se parte en dos', () => {
    expect(cuantasMesas(8)).toBe(2)
    expect(cuantasMesas(14)).toBe(2)
    expect(cuantasMesas(18)).toBe(2)
  })

  it('pasando de nueve por mesa se abre otra', () => {
    expect(cuantasMesas(19)).toBe(3)
    expect(cuantasMesas(27)).toBe(3)
    expect(cuantasMesas(28)).toBe(4)
  })

  it('el tope no deja pedir mesas de uno', () => {
    expect(topeDeMesas(8)).toBe(4)
    expect(topeDeMesas(5)).toBe(2)
    expect(topeDeMesas(3)).toBe(1)
  })
})

describe('revolver', () => {
  it('devuelve a todos, sin repetir y sin perder a nadie', () => {
    const r = revolver(gente(10))
    expect([...r].sort()).toEqual([...gente(10)].sort())
  })

  it('no toca la lista original', () => {
    const original = gente(5)
    revolver(original)
    expect(original).toEqual(gente(5))
  })

  it('con el mismo azar da el mismo resultado', () => {
    const a = revolver(gente(6), azarFijo([0.1, 0.9, 0.3, 0.7, 0.5]))
    const b = revolver(gente(6), azarFijo([0.1, 0.9, 0.3, 0.7, 0.5]))
    expect(a).toEqual(b)
  })

  it('de verdad mueve las cosas de lugar', () => {
    /* Con cien corridas, que las diez salgan siempre en el mismo orden no pasa ni de
       chiste: si pasa, el revolvedor no revuelve. */
    const vistas = new Set(Array.from({ length: 100 }, () => revolver(gente(10)).join()))
    expect(vistas.size).toBeGreaterThan(1)
  })
})

describe('el reparto al azar', () => {
  it('nadie se queda fuera ni sale dos veces', () => {
    const mesas = repartirAlAzar(gente(11), 2)
    expect(mesas.flat().sort()).toEqual([...gente(11)].sort())
    expect(new Set(mesas.flat()).size).toBe(11)
  })

  it('las mesas quedan del mismo tamaño', () => {
    const mesas = repartirAlAzar(gente(12), 3)
    expect(mesas.map((m) => m.length)).toEqual([4, 4, 4])
  })

  it('cuando no alcanza parejo, se van de uno en uno', () => {
    const mesas = repartirAlAzar(gente(11), 2)
    const tamaños = mesas.map((m) => m.length).sort()
    expect(tamaños).toEqual([5, 6])
  })

  it('sin gente no hay mesas', () => {
    expect(repartirAlAzar([], 2)).toEqual([])
  })

  it('reparte distinto de una vez a otra', () => {
    const vistas = new Set(
      Array.from({ length: 50 }, () => repartirAlAzar(gente(10), 2)[0].sort().join()),
    )
    expect(vistas.size).toBeGreaterThan(1)
  })
})

describe('el reparto parejo', () => {
  /* Ocho jugadores con montones de mil a trescientos, de cien en cien. */
  const montones: Record<string, number> = {
    j1: 1000,
    j2: 900,
    j3: 800,
    j4: 700,
    j5: 600,
    j6: 500,
    j7: 400,
    j8: 300,
  }

  it('deja las dos mesas con el mismo dinero', () => {
    const mesas = repartirParejo(gente(8), montones, 2)
    const totales = mesas.map((m) => loQueTrae(m, montones))
    expect(totales[0]).toBe(totales[1])
    expect(totales).toEqual([2600, 2600])
  })

  it('no manda a los que van ganando a la misma mesa', () => {
    /* Lo que arruina la noche: los cuatro montones grandes juntos. */
    const mesas = repartirParejo(gente(8), montones, 2)
    for (const mesa of mesas) {
      const grandes = mesa.filter((id) => montones[id] >= 700).length
      expect(grandes).toBe(2)
    }
  })

  it('con montones disparejos, la diferencia se queda chica', () => {
    const raros: Record<string, number> = { a: 5000, b: 400, c: 350, d: 300, e: 250, f: 200 }
    const mesas = repartirParejo(Object.keys(raros), raros, 2)
    const totales = mesas.map((m) => loQueTrae(m, raros))
    /* Con alguien que trae diez veces más que el resto no hay reparto perfecto, pero el
       montón grande se compensa con todos los chicos del otro lado. */
    expect(Math.abs(totales[0] - totales[1])).toBeLessThan(5000)
  })

  it('nadie se queda fuera y las mesas siguen parejas de tamaño', () => {
    const mesas = repartirParejo(gente(11), montones, 3)
    expect(mesas.flat().sort()).toEqual([...gente(11)].sort())
    expect(Math.max(...mesas.map((m) => m.length)) - Math.min(...mesas.map((m) => m.length))).toBe(
      1,
    )
  })

  it('al que no tiene nada apuntado lo cuenta en cero y no lo pierde', () => {
    const mesas = repartirParejo(['a', 'b', 'c', 'd'], { a: 1000, b: 500 }, 2)
    expect(mesas.flat().sort()).toEqual(['a', 'b', 'c', 'd'])
  })

  it('sin gente no hay mesas', () => {
    expect(repartirParejo([], {}, 2)).toEqual([])
  })
})

describe('lo que trae cada mesa', () => {
  it('suma lo apuntado y cuenta en cero lo que no', () => {
    expect(loQueTrae(['a', 'b', 'c'], { a: 300, b: 200 })).toBe(500)
  })

  it('el reparto parejo se enciende con dos montos apuntados', () => {
    expect(hayCuentas({})).toBe(false)
    expect(hayCuentas({ a: 500 })).toBe(false)
    expect(hayCuentas({ a: 500, b: 0 })).toBe(false)
    expect(hayCuentas({ a: 500, b: 300 })).toBe(true)
  })
})

describe('lo que se guarda en el teléfono', () => {
  /** Un almacén de mentiras, como el del navegador pero sin navegador. */
  const caja = () => {
    const datos: Record<string, string> = {}
    return {
      getItem: (k: string) => datos[k] ?? null,
      setItem: (k: string, v: string) => {
        datos[k] = v
      },
    }
  }

  it('lo guardado se vuelve a leer igual', () => {
    const c = caja()
    const sorteo = { ronda: 2, mesas: [['a', 'b'], ['c']], trae: { a: 500 } }
    guardarSorteo('p1', sorteo, c)
    expect(leerSorteo('p1', c)).toEqual(sorteo)
  })

  it('cada partida tiene el suyo', () => {
    const c = caja()
    guardarSorteo('p1', { ronda: 1, mesas: [['a']], trae: {} }, c)
    expect(leerSorteo('p2', c)).toEqual(SORTEO_VACIO)
  })

  it('sin nada guardado, sorteo vacío', () => {
    expect(leerSorteo('p1', caja())).toEqual(SORTEO_VACIO)
  })

  it('un guardado con basura no truena', () => {
    const c = caja()
    c.setItem('onlycards_mesas.p1', '{no es json')
    expect(leerSorteo('p1', c)).toEqual(SORTEO_VACIO)
  })

  it('limpia lo que no tiene sentido', () => {
    const c = caja()
    c.setItem(
      'onlycards_mesas.p1',
      JSON.stringify({ ronda: -3, mesas: 'nel', trae: { a: 'mucho', b: 300 } }),
    )
    expect(leerSorteo('p1', c)).toEqual({ ronda: 0, mesas: [], trae: { b: 300 } })
  })

  it('sin almacén —ventana privada— se juega igual', () => {
    expect(() => guardarSorteo('p1', SORTEO_VACIO, null)).not.toThrow()
    expect(leerSorteo('p1', null)).toEqual(SORTEO_VACIO)
  })
})
