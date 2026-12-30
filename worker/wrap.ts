import { armarWrap, wrapListo, type Persona, type Wrap } from '../src/lib/wrap'
import { calcularPosiciones } from './posiciones'
import type { Env } from './tipos'

/*
 * El wrap de una temporada, para verse sin cuenta.
 *
 * Es la única ventana de la liga que no pide sesión, así que contesta lo mínimo: las
 * cartas ya armadas y nada más. La tabla completa lleva el usuario con el que entra cada
 * quien y todas sus noches, y eso no sale de aquí.
 *
 * La llave es el link: el id de la liga y el de la temporada son UUID al azar. Quien lo
 * tenga lo puede ver, que es justo lo que se quiere al mandarlo al grupo.
 */

export interface WrapPublico {
  liga: { id: string; nombre: string; foto: string | null }
  temporada: { id: string; nombre: string; desde: string; hasta: string | null } | null
  datos: Wrap
}

/** Cambia los ids de la gente por un número cualquiera: afuera no le sirven a nadie. */
export function sinIds(w: Wrap): Wrap {
  const vistos = new Map<string, string>()
  const tapar = <T extends Persona>(p: T): T => {
    if (!vistos.has(p.id)) vistos.set(p.id, String(vistos.size + 1))
    return { ...p, id: vistos.get(p.id)! }
  }
  return {
    cartas: w.cartas.map((c) => ({
      ...c,
      gente: c.gente.map(tapar),
      ...(c.rayas ? { rayas: c.rayas.map(tapar) } : {}),
    })),
    resumen: { ...w.resumen, podio: w.resumen.podio.map(tapar) },
  }
}

export async function wrapPublico(
  env: Env,
  ligaId: string,
  pedida: string,
): Promise<WrapPublico | { error: string; estado: number }> {
  const liga = await env.DB.prepare('SELECT id, nombre, foto FROM ligas WHERE id = ?')
    .bind(ligaId)
    .first<{ id: string; nombre: string; foto: string | null }>()
  const noExiste = { error: 'Ese resumen ya no existe', estado: 404 }
  if (!liga) return noExiste

  const tabla = await calcularPosiciones(env, ligaId, pedida)
  /* Sin cuenta sólo se ve justo lo que dice el link. Un id que no está caería en la
     temporada de hoy, y "todo" en una liga con temporadas enseñaría también la que se
     está jugando: ninguna de las dos es la que alguien quiso mandar. */
  const temporada = tabla.temporadas.find((t) => t.id === pedida) ?? null
  if (temporada ? tabla.temporada !== temporada.id : pedida !== 'todo' || tabla.temporadas.length > 0)
    return noExiste

  const hoy = new Date().toISOString().slice(0, 10)
  const datos = wrapListo(temporada, hoy) ? armarWrap(tabla) : null
  if (!datos) return { error: 'El resumen de esa temporada todavía no está listo', estado: 404 }

  return {
    liga: { id: liga.id, nombre: liga.nombre, foto: liga.foto },
    temporada: temporada && {
      id: temporada.id,
      nombre: temporada.nombre,
      desde: temporada.desde,
      hasta: temporada.hasta,
    },
    datos: sinIds(datos),
  }
}
