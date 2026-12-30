import { EPS } from './money'

/*
 * Lo que se necesita de la tabla, dicho aquí y no traído de `api.ts`: esto corre en el
 * teléfono y también en el servidor, y cada lado tiene su propia tabla.
 */
interface Posicion {
  usuarioId: string
  nombre: string
  foto: string | null
  partidas: number
  balance: number
  mejor: number
  peor: number
  puntos: number
  mejorRacha: number
  serie: number[]
  recompras: number
  montoRecompras: number
  puedePodio?: boolean
  detalle?: { fecha: string; nombre: string | null; resultado: number }[]
}

export interface TablaDelWrap {
  posiciones: Posicion[]
  partidasContadas: number
  dineroMovido: number
  promedioMesa: number
  mayorMesa: { monto: number; detalle: string } | null
  fechas: string[]
  caraACara: { a: string; b: string; ganoA: number; ganoB: number }[]
}

/*
 * El wrap de la temporada: la historia del semestre contada en una baraja.
 *
 * Cada dato es una carta y siempre la misma: la del que más recompró es el 7 aunque una
 * liga no tenga con qué llenar el 6. Las que no tienen nada que decir no se reparten. El
 * As es del campeón y por eso va al último.
 *
 * Aquí sólo se decide qué se cuenta; cómo se ve vive en `screens/liga/Wrap.tsx`. No pide
 * nada nuevo al servidor: todo sale de la tabla que la liga ya tiene cargada.
 */

export interface Persona {
  id: string
  nombre: string
  foto: string | null
}

export interface Raya extends Persona {
  serie: number[]
}

export type Formato = 'dinero' | 'saldo' | 'numero' | 'texto'

export interface Carta {
  id:
    | 'numeros'
    | 'cara'
    | 'fiel'
    | 'palazo'
    | 'batacazo'
    | 'recompras'
    | 'racha'
    | 'duelo'
    | 'carrera'
    | 'remontada'
    | 'cajero'
    | 'dinero'
    | 'campeon'
  rango: string
  titulo: string
  cifra: { valor: number | string; formato: Formato }
  /** De quién habla la carta. Más de uno cuando empataron. */
  gente: Persona[]
  pie: string
  /** Sólo en la carrera. */
  rayas?: Raya[]
}

export interface Resumen {
  /** Los tres del campeonato, en orden. */
  podio: (Persona & { puntos: number; balance: number })[]
  renglones: { etiqueta: string; quien: string; valor: string }[]
}

export interface Wrap {
  cartas: Carta[]
  resumen: Resumen
}

const pesos = (n: number) => '$' + Math.round(Math.abs(n)).toLocaleString('es-MX')
export const conSigno = (n: number) => {
  const r = Math.round(n)
  return r === 0 ? '$0' : (r > 0 ? '+' : '−') + pesos(r)
}

const persona = (p: Posicion): Persona => ({ id: p.usuarioId, nombre: p.nombre, foto: p.foto })

/** "Omar", "Omar y Chuy", "Omar, Chuy y Beto", "Omar, Chuy y 3 más". */
export function juntar(nombres: string[]): string {
  if (nombres.length <= 1) return nombres[0] ?? ''
  if (nombres.length <= 3) return `${nombres.slice(0, -1).join(', ')} y ${nombres.at(-1)}`
  return `${nombres.slice(0, 2).join(', ')} y ${nombres.length - 2} más`
}

/** "viernes 14 de agosto", o el texto tal cual si no es una fecha. */
export function diaLargo(texto: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto)
  if (!m) return texto
  return new Date(+m[1], +m[2] - 1, +m[3])
    .toLocaleDateString('es-MX', { weekday: 'long', day: 'numeric', month: 'long' })
    .replace(',', '')
}

/** Todos los que comparten el primer lugar en algo; nadie si el número no dice nada. */
function punteros(gente: Posicion[], valor: (p: Posicion) => number): Posicion[] {
  const tope = Math.max(0, ...gente.map(valor))
  if (tope <= EPS) return []
  return gente.filter((p) => Math.abs(valor(p) - tope) <= EPS)
}

const nochesDe = (n: number) => `${n} ${n === 1 ? 'noche' : 'noches'}`

/** Cuándo fue la noche en que alguien hizo ese resultado. */
function cuando(p: Posicion, resultado: number): string {
  const n = p.detalle?.find((d) => Math.abs(d.resultado - resultado) <= EPS)
  if (!n) return ''
  return n.nombre ? `${n.nombre}, ${diaLargo(n.fecha)}` : diaLargo(n.fecha)
}

/** Con menos de esto no hay temporada que contar. */
export const NOCHES_MINIMAS = 3

export function armarWrap(t: TablaDelWrap): Wrap | null {
  if (t.partidasContadas < NOCHES_MINIMAS || t.posiciones.length < 2) return null

  const todos = t.posiciones
  /* El mismo orden con el que la tabla y el palmarés nombran al campeón. */
  const campeonato = todos
    .filter((p) => p.puedePodio !== false)
    .sort((a, b) => b.puntos - a.puntos || b.balance - a.balance)
  const campeon = campeonato[0]
  if (!campeon) return null
  const porSaldo = [...todos].sort((a, b) => b.balance - a.balance)
  const rico = porSaldo[0]
  const cajero = porSaldo[porSaldo.length - 1]

  const cartas: Carta[] = []
  const renglones: Resumen['renglones'] = []

  cartas.push({
    id: 'numeros',
    rango: '2',
    titulo: 'Esto pasó por la mesa',
    cifra: { valor: t.dineroMovido, formato: 'dinero' },
    gente: [],
    pie: `En ${nochesDe(t.partidasContadas)}, entre ${todos.length} jugadores. Una noche normal juntó ${pesos(t.promedioMesa)}.`,
  })

  if (t.mayorMesa && t.mayorMesa.monto > 0) {
    const veces = t.promedioMesa > 0 ? t.mayorMesa.monto / t.promedioMesa : 0
    cartas.push({
      id: 'cara',
      rango: '3',
      titulo: 'La noche más cara',
      cifra: { valor: t.mayorMesa.monto, formato: 'dinero' },
      gente: [],
      pie:
        (/^\d{4}-/.test(t.mayorMesa.detalle)
          ? `Fue el ${diaLargo(t.mayorMesa.detalle)}.`
          : `Fue en “${t.mayorMesa.detalle}”.`) +
        (veces >= 1.2 ? ` Se jugó ${veces.toFixed(1)} veces lo de una noche normal.` : ''),
    })
  }

  const fieles = punteros(todos, (p) => p.partidas)
  if (fieles.length > 0) {
    const n = fieles[0].partidas
    const completa = n === t.partidasContadas
    cartas.push({
      id: 'fiel',
      rango: '4',
      titulo: fieles.length > 1 ? 'Los que nunca fallan' : 'El que nunca falla',
      cifra: { valor: `${n} de ${t.partidasContadas}`, formato: 'texto' },
      gente: fieles.map(persona),
      pie: completa
        ? 'Asistencia perfecta. Ni una sola noche en su casa.'
        : `${nochesDe(n)} sentado a la mesa. Nadie vino más.`,
    })
  }

  const palazo = punteros(todos, (p) => p.mejor)[0]
  if (palazo) {
    const dia = cuando(palazo, palazo.mejor)
    cartas.push({
      id: 'palazo',
      rango: '5',
      titulo: 'El palazo de la temporada',
      cifra: { valor: palazo.mejor, formato: 'saldo' },
      gente: [persona(palazo)],
      pie: `En una sola noche${dia ? `: ${dia}` : ''}.`,
    })
    renglones.push({
      etiqueta: 'El palazo',
      quien: palazo.nombre,
      valor: conSigno(palazo.mejor),
    })
  }

  const batacazo = punteros(todos, (p) => -p.peor)[0]
  if (batacazo) {
    const dia = cuando(batacazo, batacazo.peor)
    cartas.push({
      id: 'batacazo',
      rango: '6',
      titulo: 'La noche para olvidar',
      cifra: { valor: batacazo.peor, formato: 'saldo' },
      gente: [persona(batacazo)],
      pie: `${dia ? `${dia[0].toUpperCase()}${dia.slice(1)}. ` : ''}Perdón por recordarlo.`,
    })
    renglones.push({
      etiqueta: 'El batacazo',
      quien: batacazo.nombre,
      valor: conSigno(batacazo.peor),
    })
  }

  const recompradores = punteros(todos, (p) => p.recompras)
  if (recompradores.length > 0) {
    const n = recompradores[0].recompras
    const total = todos.reduce((a, p) => a + p.recompras, 0)
    const monto = todos.reduce((a, p) => a + p.montoRecompras, 0)
    cartas.push({
      id: 'recompras',
      rango: '7',
      titulo: '“Otra y ya”',
      cifra: { valor: `${n} ${n === 1 ? 'recompra' : 'recompras'}`, formato: 'texto' },
      gente: recompradores.map(persona),
      pie:
        (recompradores.length === 1 && recompradores[0].montoRecompras > 0
          ? `Le costaron ${pesos(recompradores[0].montoRecompras)}. `
          : '') + `Entre toda la liga fueron ${total}, por ${pesos(monto)}.`,
    })
    renglones.push({
      etiqueta: 'Más recompras',
      quien: juntar(recompradores.map((p) => p.nombre)),
      valor: String(n),
    })
  }

  const enRacha = punteros(todos, (p) => p.mejorRacha)
  if (enRacha.length > 0 && enRacha[0].mejorRacha >= 2) {
    const n = enRacha[0].mejorRacha
    cartas.push({
      id: 'racha',
      rango: '8',
      titulo: 'La racha más larga',
      cifra: { valor: `${n} al hilo`, formato: 'texto' },
      gente: enRacha.map(persona),
      pie: `${nochesDe(n)} seguidas saliendo con más de lo que puso.`,
    })
    renglones.push({
      etiqueta: 'Mejor racha',
      quien: juntar(enRacha.map((p) => p.nombre)),
      valor: nochesDe(n),
    })
  }

  /* La paternidad: la pareja más dispareja. Con tres duelos mínimo, que un 2 a 0 es
     casualidad y no paternidad. */
  const quien = new Map(todos.map((p) => [p.usuarioId, p]))
  const duelo = t.caraACara
    .filter((d) => quien.has(d.a) && quien.has(d.b))
    .filter((d) => d.ganoA + d.ganoB >= 3 && Math.abs(d.ganoA - d.ganoB) >= 2)
    .sort(
      (x, y) =>
        Math.abs(y.ganoA - y.ganoB) - Math.abs(x.ganoA - x.ganoB) ||
        x.ganoA + x.ganoB - (y.ganoA + y.ganoB),
    )[0]
  if (duelo) {
    const ganaA = duelo.ganoA > duelo.ganoB
    const papa = quien.get(ganaA ? duelo.a : duelo.b)!
    const hijo = quien.get(ganaA ? duelo.b : duelo.a)!
    const mas = Math.max(duelo.ganoA, duelo.ganoB)
    const menos = Math.min(duelo.ganoA, duelo.ganoB)
    cartas.push({
      id: 'duelo',
      rango: '9',
      titulo: 'La paternidad del año',
      cifra: { valor: `${mas} a ${menos}`, formato: 'texto' },
      gente: [persona(papa), persona(hijo)],
      pie: `De las ${mas + menos} noches en que se vieron las caras, ${papa.nombre} quedó arriba de ${hijo.nombre} en ${mas}.`,
    })
    renglones.push({
      etiqueta: 'La paternidad',
      quien: `${papa.nombre} sobre ${hijo.nombre}`,
      valor: `${mas} a ${menos}`,
    })
  }

  if (t.fechas.length >= NOCHES_MINIMAS) {
    const cambios = cambiosDeLider(todos.map((p) => p.serie))
    cartas.push({
      id: 'carrera',
      rango: '10',
      titulo: 'La carrera por la caja',
      cifra: {
        valor: cambios === 0 ? 'Sin rival' : `${cambios} ${cambios === 1 ? 'cambio' : 'cambios'}`,
        formato: 'texto',
      },
      gente: [],
      pie:
        cambios === 0
          ? 'La misma persona fue adelante en dinero de principio a fin.'
          : `${cambios === 1 ? 'Una vez cambió' : `${cambios} veces cambió`} de manos el primer lugar en dinero.`,
      rayas: porSaldo.slice(0, 4).map((p) => ({ ...persona(p), serie: p.serie })),
    })
  }

  /* La remontada: quién subió más desde su punto más hondo hasta el cierre. */
  const remontada = todos
    .filter((p) => p.serie.length > 0)
    .map((p) => {
      const fondo = Math.min(...p.serie)
      return { p, fondo, subio: p.balance - fondo }
    })
    .filter((r) => r.fondo < -EPS && r.subio > EPS)
    .sort((a, b) => b.subio - a.subio)[0]
  if (remontada) {
    cartas.push({
      id: 'remontada',
      rango: 'J',
      titulo: 'La remontada',
      cifra: { valor: remontada.subio, formato: 'saldo' },
      gente: [persona(remontada.p)],
      pie: `Llegó a ir en ${conSigno(remontada.fondo)} y cerró la temporada en ${conSigno(remontada.p.balance)}.`,
    })
  }

  if (cajero.balance < -EPS) {
    cartas.push({
      id: 'cajero',
      rango: 'Q',
      titulo: 'El patrocinador oficial',
      cifra: { valor: cajero.balance, formato: 'saldo' },
      gente: [persona(cajero)],
      pie: 'Sin su apoyo esta liga no sería posible. La mesa le da las gracias.',
    })
    renglones.push({
      etiqueta: 'El patrocinador',
      quien: cajero.nombre,
      valor: conSigno(cajero.balance),
    })
  }

  /* Sólo cuando no es el campeón: si lo es, esta carta echaría a perder la que sigue. */
  if (rico.usuarioId !== campeon.usuarioId && rico.balance > EPS) {
    cartas.push({
      id: 'dinero',
      rango: 'K',
      titulo: 'Quien más se llevó',
      cifra: { valor: rico.balance, formato: 'saldo' },
      gente: [persona(rico)],
      pie: 'El rey de la caja. Pero el campeonato se gana con puntos, y ése es de alguien más.',
    })
    renglones.push({
      etiqueta: 'El rey de la caja',
      quien: rico.nombre,
      valor: conSigno(rico.balance),
    })
  }

  const segundo = campeonato[1]
  const ventaja = segundo ? campeon.puntos - segundo.puntos : 0
  cartas.push({
    id: 'campeon',
    rango: 'A',
    titulo: 'Campeón de la temporada',
    cifra: { valor: `${campeon.puntos} puntos`.replace('-', '−'), formato: 'texto' },
    gente: [persona(campeon)],
    pie:
      `${nochesDe(campeon.partidas)}, saldo de ${conSigno(campeon.balance)}` +
      (!segundo
        ? '.'
        : ventaja === 0
          ? ` y un empate en puntos con ${segundo.nombre} que se decidió por saldo.`
          : ` y ${ventaja} ${ventaja === 1 ? 'punto' : 'puntos'} de ventaja sobre ${segundo.nombre}.`),
  })

  return {
    cartas,
    resumen: {
      podio: campeonato
        .slice(0, 3)
        .map((p) => ({ ...persona(p), puntos: p.puntos, balance: p.balance })),
      renglones,
    },
  }
}

/**
 * Cuántas veces cambió de manos el primer lugar en dinero.
 *
 * Empatar arriba no es rebasar: mientras el que iba adelante siga igualado con el mejor,
 * sigue siendo suyo.
 */
export function cambiosDeLider(series: number[][]): number {
  const noches = Math.max(0, ...series.map((s) => s.length))
  let lider = -1
  let cambios = 0
  for (let i = 0; i < noches; i++) {
    const tope = Math.max(...series.map((s) => s[i] ?? 0))
    if (lider >= 0 && (series[lider][i] ?? 0) >= tope - EPS) continue
    const nuevo = series.findIndex((s) => (s[i] ?? 0) >= tope - EPS)
    if (lider >= 0) cambios++
    lider = nuevo
  }
  return cambios
}

/** El link que lo abre. Se ve sin cuenta: ver `worker/wrap.ts`. */
export const linkDelWrap = (origen: string, ligaId: string, temporada: string | null) =>
  `${origen}/?wrap=${encodeURIComponent(ligaId)}&temporada=${encodeURIComponent(temporada ?? 'todo')}`

/** Lo que se manda al chat. No dice quién ganó: para eso hay que abrirlo. */
export const mensajeDelWrap = (liga: string, temporada: string | null, link: string) =>
  `🃏 Ya salió el resumen de ${temporada ? `${temporada}, ` : ''}${liga}. Ábrelo y velo carta por carta, sin usuario ni PIN:\n${link}`

/** Cuántos días antes del cierre se puede abrir: la posada suele caer antes del día 31. */
const DIAS_DE_GRACIA = 7

/**
 * Si ya se le puede enseñar a toda la liga.
 *
 * En una temporada con fecha de cierre, desde una semana antes. En una liga que no usa
 * temporadas no hay cierre que esperar. Y una sin fecha de cierre sigue corriendo: ahí
 * sólo lo ve un admin, que es quien puede ponérsela.
 */
export function wrapListo(temporada: { hasta: string | null } | null, hoy: string): boolean {
  if (temporada === null) return true
  if (temporada.hasta === null) return false
  const [a, m, d] = temporada.hasta.split('-').map(Number)
  const abre = new Date(Date.UTC(a, m - 1, d - DIAS_DE_GRACIA)).toISOString().slice(0, 10)
  return hoy >= abre
}
