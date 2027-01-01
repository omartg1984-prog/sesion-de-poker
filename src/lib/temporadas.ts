import type { Temporada } from './api'

/*
 * Las cuentas de fechas de una temporada.
 *
 * Aquí y no en la pantalla porque son lo único que puede salir mal en silencio —un
 * semestre mal calculado deja una noche en el campeonato equivocado— y así se prueban
 * solas, sin tener que abrir la liga.
 */

/** Un día del calendario, corto: 1 jul 2026. */
export function diaCorto(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  })
}

/** De cuándo a cuándo corre, para leerlo de un vistazo. */
export function cuandoCorre(t: Temporada): string {
  return t.hasta === null
    ? `Desde el ${diaCorto(t.desde)} · sigue corriendo`
    : `${diaCorto(t.desde)} — ${diaCorto(t.hasta)}`
}

/**
 * El semestre en el que cae una fecha, ya con nombre.
 *
 * Es lo que se propone al crear una temporada, porque es como la casa las cuenta: las
 * reglas dicen "la temporada corre de julio a diciembre" y en diciembre se cierra con
 * posada. Así dar de alta la del semestre en curso es abrir y guardar, sin escribir
 * fechas. Se puede cambiar todo.
 */
export function semestreDe(iso: string): { nombre: string; desde: string; hasta: string } {
  const [a, m] = iso.split('-').map(Number)
  return m >= 7
    ? { nombre: `${a} · Jul–Dic`, desde: `${a}-07-01`, hasta: `${a}-12-31` }
    : { nombre: `${a} · Ene–Jun`, desde: `${a}-01-01`, hasta: `${a}-06-30` }
}

/* ------------------------------------------------------------------ las noches */

/** El día de hoy en el reloj de aquí. En UTC, después de las seis ya sería mañana. */
export function hoyAqui(d = new Date()): string {
  const dos = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

/** El día que sigue. */
export function diaSiguiente(iso: string): string {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(Date.UTC(a, m - 1, d + 1)).toISOString().slice(0, 10)
}

/** Si esa noche cae en la temporada. Los dos extremos cuentan, igual que en el servidor. */
export const caeEn = (t: Temporada, fecha: string): boolean =>
  fecha >= t.desde && (t.hasta === null || fecha <= t.hasta)

export interface Grupo<P> {
  /** null = las noches que no caen en ninguna. */
  temporada: Temporada | null
  partidas: P[]
  enCurso: boolean
}

/**
 * Las partidas de la liga, cada una en su temporada.
 *
 * De la más nueva a la más vieja, y al final las que no caen en ninguna. La que corre hoy
 * sale aunque todavía no tenga noches; las demás vacías no, que no hay nada que abrir.
 */
export function agruparPorTemporada<P extends { fecha: string }>(
  partidas: P[],
  temporadas: Temporada[],
  hoy: string,
): Grupo<P>[] {
  const grupos: Grupo<P>[] = [...temporadas]
    .sort((a, b) => b.desde.localeCompare(a.desde))
    .map((t) => ({
      temporada: t,
      partidas: partidas.filter((p) => caeEn(t, p.fecha)),
      enCurso: caeEn(t, hoy),
    }))
  const sueltas = partidas.filter((p) => !temporadas.some((t) => caeEn(t, p.fecha)))
  grupos.push({ temporada: null, partidas: sueltas, enCurso: false })
  return grupos.filter((g) => g.enCurso || g.partidas.length > 0)
}

export interface Cierre {
  /** El día en que quedaría cerrada: el de la última noche jugada. */
  hasta: string
  noches: number
  /** Noches ya empezadas que siguen abiertas. Con una así no se puede cerrar. */
  abiertas: number
  /** Las que ya están en el calendario para después y quedarían fuera. */
  despues: number
  /** Falta la temporada que sigue: sin ella, lo que venga no cae en ninguna. */
  siguiente: { nombre: string; desde: string } | null
}

/**
 * Cómo quedaría cerrar ya una temporada, o null si no hay nada que cerrar.
 *
 * Se cierra con la última noche jugada y no con el día de hoy: así la que sigue puede
 * empezar al día siguiente de la final, y una noche que se juegue hoy mismo cae en la
 * nueva y no en la que ya se cobró.
 */
export function cierreDe(
  t: Temporada,
  partidas: { fecha: string; estado: string }[],
  temporadas: Temporada[],
  hoy: string,
): Cierre | null {
  if (!caeEn(t, hoy)) return null
  const suyas = partidas.filter((p) => caeEn(t, p.fecha))
  const jugadas = suyas.filter((p) => p.fecha <= hoy)
  if (jugadas.length === 0) return null
  const hasta = jugadas.reduce((u, p) => (p.fecha > u ? p.fecha : u), '')
  if (hasta === t.hasta) return null
  const desde = diaSiguiente(hasta)
  return {
    hasta,
    noches: jugadas.length,
    abiertas: jugadas.filter((p) => p.estado === 'abierta').length,
    despues: suyas.length - jugadas.length,
    siguiente: temporadas.some((x) => x.desde > t.desde)
      ? null
      : { nombre: nombreSiguiente(t.nombre, desde), desde },
  }
}

/** Después del Apertura viene el Clausura; si la liga no las llama así, el semestre. */
export function nombreSiguiente(nombre: string, desde: string): string {
  const m = /^(apertura|clausura)\s+(\d{4})$/i.exec(nombre.trim())
  if (!m) return semestreDe(desde).nombre
  return m[1].toLowerCase() === 'apertura' ? `Clausura ${+m[2] + 1}` : `Apertura ${m[2]}`
}
