/*
 * El sorteo de las mesas de la noche.
 *
 * Cuando llegan diez o doce, la noche se parte en dos mesas, y partirla a ojo siempre
 * acaba igual: los cuates de un lado y los que mejor juegan del otro. Aquí se echa a la
 * suerte y se acabó la discusión.
 *
 * Dos repartos, y los dos son el mismo en el fondo:
 *
 *  - **Al azar**, para empezar la noche. Nadie trae nada todavía, así que no hay nada
 *    que balancear: se revuelve y se reparte.
 *  - **Parejo**, para el cambio de media noche. Ahí sí importa cuánto trae cada quien:
 *    si los cuatro que van ganando quedan en la misma mesa, esa mesa tiene el triple de
 *    dinero y la otra juega a nada. Se reparte en serpentina —el que más trae a la
 *    primera, el que sigue a la segunda, y de regreso— que es la manera de toda la vida
 *    de hacer equipos parejos.
 *
 * Todo lo de aquí es una cuenta y ya: no hay ciclos que puedan quedarse dando vueltas
 * ni nada que pueda trabar la partida. Y nada de esto toca la base: el sorteo vive en
 * el teléfono del que lo hizo y de ahí se manda al grupo.
 */

/** De cuántos para arriba tiene sentido partir la noche. */
export const MINIMO_PARA_MESAS = 8

/** Más de esto en una mesa ya no se juega: se reparten las cartas y se hace de noche. */
export const MAXIMO_POR_MESA = 9

/** Lo mínimo que se sienta en una mesa para que sea una mesa. */
const MINIMO_POR_MESA = 2

export interface Sorteo {
  /** Cuántas veces se ha sorteado esta noche. 0 = todavía no. */
  ronda: number
  /** Los jugadores de cada mesa, por su id de participación. */
  mesas: string[][]
  /** Lo que trae cada quien enfrente, escrito a mano. id → pesos. */
  trae: Record<string, number>
}

export const SORTEO_VACIO: Sorteo = { ronda: 0, mesas: [], trae: {} }

/** Cuántas mesas propone la app para tanta gente. */
export function cuantasMesas(jugadores: number): number {
  if (jugadores < MINIMO_PARA_MESAS) return 1
  return Math.max(2, Math.ceil(jugadores / MAXIMO_POR_MESA))
}

/** Hasta cuántas mesas se pueden pedir sin dejar una con un solo jugador. */
export function topeDeMesas(jugadores: number): number {
  return Math.max(1, Math.min(4, Math.floor(jugadores / MINIMO_POR_MESA)))
}

/**
 * Revuelve una lista sin tocar la original.
 *
 * El azar se puede pasar aparte para poder probarlo: con un azar de mentiras el reparto
 * es el mismo siempre y las pruebas dicen algo.
 */
export function revolver<T>(lista: T[], azar: () => number = Math.random): T[] {
  const r = [...lista]
  for (let i = r.length - 1; i > 0; i--) {
    const j = Math.floor(azar() * (i + 1))
    const t = r[i]
    r[i] = r[j]
    r[j] = t
  }
  return r
}

/** Deja las mesas vacías, tantas como se pidan. */
const vacias = (cuantas: number): string[][] =>
  Array.from({ length: Math.max(1, cuantas) }, () => [] as string[])

/**
 * El reparto de arranque: se revuelve y se van repartiendo de una en una.
 *
 * Las mesas quedan del mismo tamaño, o con uno de diferencia cuando no alcanza a
 * repartirse parejo. No mira nada más: es el volado.
 */
export function repartirAlAzar(
  ids: string[],
  cuantas: number,
  azar: () => number = Math.random,
): string[][] {
  if (ids.length === 0) return []
  const mesas = vacias(cuantas)
  revolver(ids, azar).forEach((id, i) => mesas[i % mesas.length].push(id))
  return mesas
}

/**
 * El reparto del cambio: en serpentina, de más a menos de lo que trae cada quien.
 *
 * El que más trae va a la primera mesa, el segundo a la segunda, y al llegar al final
 * se regresa —de ahí lo de serpentina—. Así las mesas acaban con montones parecidos sin
 * tener que andar probando combinaciones.
 *
 * Se revuelve antes de ordenar para que los que traen lo mismo —y todos los que no
 * tienen nada apuntado— no caigan siempre en el mismo lugar.
 */
export function repartirParejo(
  ids: string[],
  trae: Record<string, number>,
  cuantas: number,
  azar: () => number = Math.random,
): string[][] {
  if (ids.length === 0) return []
  const mesas = vacias(cuantas)
  const monto = (id: string) => (Number.isFinite(trae[id]) ? trae[id] : 0)
  const ordenados = revolver(ids, azar).sort((a, b) => monto(b) - monto(a))

  ordenados.forEach((id, i) => {
    const vuelta = Math.floor(i / mesas.length)
    const paso = i % mesas.length
    /* En las vueltas pares se reparte de izquierda a derecha y en las nones al revés:
       así al que más trae de esta vuelta le toca la mesa que menos lleva. */
    const donde = vuelta % 2 === 0 ? paso : mesas.length - 1 - paso
    mesas[donde].push(id)
  })
  return mesas
}

/** Lo que junta una mesa, sumando lo que trae cada uno de los suyos. */
export function loQueTrae(mesa: string[], trae: Record<string, number>): number {
  return mesa.reduce((a, id) => a + (Number.isFinite(trae[id]) ? trae[id] : 0), 0)
}

/**
 * Si ya hay con qué repartir parejo.
 *
 * Con un solo monto apuntado no hay nada que balancear, así que el botón del reparto
 * parejo no se enciende hasta que haya al menos dos.
 */
export function hayCuentas(trae: Record<string, number>): boolean {
  return Object.values(trae).filter((v) => Number.isFinite(v) && v > 0).length >= 2
}

/* ---------- guardado en el teléfono ---------- */

/*
 * El sorteo no va a la base a propósito.
 *
 * La vez pasada esto se guardaba en una columna nueva de `partidas`, la migración no se
 * aplicó en producción y durante una noche entera arrancar una partida tronaba, porque
 * arrancarla es guardarla. Aquí vive en el teléfono del que sortea y se manda al grupo:
 * si algo falla, falla el sorteo y la noche sigue.
 */

type Caja = Pick<Storage, 'getItem' | 'setItem'>

const CLAVE = 'onlycards_mesas'

const delNavegador = (): Caja | null => {
  try {
    return globalThis.localStorage ?? null
  } catch {
    return null
  }
}

/** Lee el sorteo guardado de una partida. Lo que no se entienda vuelve vacío. */
export function leerSorteo(partidaId: string, caja: Caja | null = delNavegador()): Sorteo {
  try {
    const crudo = caja?.getItem(`${CLAVE}.${partidaId}`)
    if (!crudo) return SORTEO_VACIO
    const g = JSON.parse(crudo) as Record<string, unknown>
    const mesas = Array.isArray(g.mesas)
      ? (g.mesas as unknown[])
          .filter(Array.isArray)
          .map((m) => (m as unknown[]).map(String).filter(Boolean))
      : []
    const trae: Record<string, number> = {}
    if (g.trae && typeof g.trae === 'object')
      for (const [k, v] of Object.entries(g.trae as Record<string, unknown>))
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) trae[k] = v
    const ronda = typeof g.ronda === 'number' && Number.isFinite(g.ronda) ? Math.max(0, g.ronda) : 0
    return { ronda, mesas, trae }
  } catch {
    return SORTEO_VACIO
  }
}

/** Guarda el sorteo. Si el teléfono no deja guardar, se juega igual. */
export function guardarSorteo(
  partidaId: string,
  sorteo: Sorteo,
  caja: Caja | null = delNavegador(),
) {
  try {
    caja?.setItem(`${CLAVE}.${partidaId}`, JSON.stringify(sorteo))
  } catch {
    /* ventana privada o permisos cerrados: el sorteo vale para este rato */
  }
}
