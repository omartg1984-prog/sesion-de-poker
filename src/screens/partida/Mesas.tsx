import { Dices, Scale } from 'lucide-react'
import Cara from '../../components/Cara'
import NumInput from '../../components/NumInput'
import ShareBlock from '../../components/ShareBlock'
import { money } from '../../lib/money'
import type { DatosTabla } from '../../lib/imagenTablas'
import {
  cuantasMesas,
  hayCuentas,
  loQueTrae,
  repartirAlAzar,
  repartirParejo,
  topeDeMesas,
  type Sorteo,
} from '../../lib/mesas'
import type { Participacion } from '../../lib/api'

/*
 * El sorteo de las mesas, en una pantalla.
 *
 * Dos botones y una lista. El primero echa el volado para arrancar la noche; el
 * segundo, el del cambio de media noche, reparte por lo que trae cada quien enfrente
 * para que el dinero no se quede todo en una mesa.
 *
 * Lo que trae cada uno se apunta a ojo, en dinero y no ficha por ficha: no tiene que
 * cuadrar al peso. Lo que arruina una mesa es que de un lado haya el triple, no que
 * falten doscientos.
 *
 * Nada de esto se guarda en la base, a propósito: vive en el teléfono del que sortea y
 * de ahí se manda al grupo. Así, si algo falla, falla el sorteo y la noche sigue.
 */

const ordinal = ['Mesa 1', 'Mesa 2', 'Mesa 3', 'Mesa 4']

interface Props {
  participaciones: Participacion[]
  nombrePartida: string
  nombreLiga: string
  sorteo: Sorteo
  puedeEditar: boolean
  onSorteo: (s: Sorteo) => void
}

export default function Mesas({
  participaciones,
  nombrePartida,
  nombreLiga,
  sorteo,
  puedeEditar,
  onSorteo,
}: Props) {
  const quien = (id: string) => participaciones.find((p) => p.id === id)
  const tope = topeDeMesas(participaciones.length)
  /* Si no se ha sorteado, la app propone; si ya, se respeta lo que quedó. */
  const cuantas = Math.min(
    tope,
    sorteo.mesas.length > 0 ? sorteo.mesas.length : cuantasMesas(participaciones.length),
  )

  /*
   * Las mesas que se enseñan, ya limpias.
   *
   * Entre el sorteo y el cambio de mesa puede llegar alguien o irse otro: los que ya no
   * están se caen de su mesa y los que llegaron salen aparte, para que se vea que les
   * falta lugar en vez de que desaparezcan.
   */
  const mesas = sorteo.mesas.map((m) => m.filter((id) => quien(id)))
  const sentados = new Set(mesas.flat())
  const sinMesa = participaciones.filter((p) => !sentados.has(p.id))
  const yaHay = mesas.some((m) => m.length > 0)

  const ids = participaciones.map((p) => p.id)
  const conCuentas = hayCuentas(sorteo.trae)

  const sortear = (parejo: boolean) =>
    onSorteo({
      ...sorteo,
      ronda: sorteo.ronda + 1,
      mesas: parejo
        ? repartirParejo(ids, sorteo.trae, cuantas)
        : repartirAlAzar(ids, cuantas),
    })

  const apuntar = (id: string, v: number) =>
    onSorteo({ ...sorteo, trae: { ...sorteo.trae, [id]: Math.max(0, v) } })

  /* ---------- lo que se manda al grupo ---------- */

  const filas: string[][] = []
  const fotos: (string | null)[] = []
  mesas.forEach((mesa, i) => {
    mesa.forEach((id) => {
      const p = quien(id)!
      /* El nombre primero porque la cara va pegada a la primera columna: con la mesa
         delante, cada cara quedaba junto a un "Mesa 1" en vez de junto a su dueño. */
      filas.push([
        p.nombre,
        ordinal[i] ?? `Mesa ${i + 1}`,
        ...(conCuentas ? [sorteo.trae[id] ? money(sorteo.trae[id]) : '—'] : []),
      ])
      fotos.push(p.foto)
    })
  })

  const imagen: DatosTabla = {
    tipo: 'tabla',
    titulo: nombreLiga,
    subtitulo: nombrePartida,
    gorro: '♠ CÓMO QUEDARON LAS MESAS',
    columnas: ['Jugador', 'Mesa', ...(conCuentas ? ['Trae'] : [])],
    filas,
    fotos,
    pie: `${participaciones.length} jugadores · ${mesas.length} ${
      mesas.length === 1 ? 'mesa' : 'mesas'
    }`,
  }

  const texto = () => {
    const lineas = [`♠ ${nombreLiga} — ${nombrePartida}`, '']
    mesas.forEach((mesa, i) => {
      lineas.push(`${ordinal[i] ?? `Mesa ${i + 1}`}:`)
      for (const id of mesa) lineas.push(`  · ${quien(id)!.nombre}`)
      if (conCuentas) lineas.push(`  (traen ${money(loQueTrae(mesa, sorteo.trae))})`)
      lineas.push('')
    })
    return lineas.join('\n').trim()
  }

  /* ---------- la pantalla ---------- */

  return (
    <>
      <section className="panel">
        <p className="panel-title">
          <span>Sortear las mesas</span>
        </p>
        <p className="mt-0 mb-3 text-[13px] leading-relaxed text-ink-soft">
          Hoy son <b className="text-ink">{participaciones.length}</b>. Pártelos a la suerte y se
          acabó la discusión de quién se sienta con quién.
        </p>

        <p className="field-label mt-0 mb-1.5">¿En cuántas mesas?</p>
        <div className="mb-3 flex gap-1.5">
          {Array.from({ length: Math.max(1, tope - 1) }, (_, i) => i + 2).map((n) => (
            <button
              key={n}
              type="button"
              disabled={!puedeEditar}
              aria-pressed={n === cuantas}
              onClick={() =>
                onSorteo({
                  ...sorteo,
                  mesas: yaHay ? repartirAlAzar(ids, n) : Array.from({ length: n }, () => []),
                  ronda: yaHay ? sorteo.ronda + 1 : sorteo.ronda,
                })
              }
              className={`flex-1 cursor-pointer rounded-lg border-none py-2.5 text-[13px] font-bold transition-colors disabled:cursor-default ${
                n === cuantas ? 'bg-marca text-white' : 'bg-[#e6e1d8] text-ink-soft'
              }`}
            >
              {n} mesas
            </button>
          ))}
        </div>

        {puedeEditar && (
          <button type="button" className="btn btn-marca mb-2" onClick={() => sortear(false)}>
            <Dices size={17} strokeWidth={2.4} />
            {yaHay ? 'Volver a sortear al azar' : 'Sortear al azar'}
          </button>
        )}

        {puedeEditar && (
          <>
            <button
              type="button"
              className="btn btn-ghost mb-1.5 disabled:opacity-45"
              disabled={!conCuentas}
              onClick={() => sortear(true)}
            >
              <Scale size={17} strokeWidth={2.4} />
              Resortear parejo por lo que traen
            </button>
            <p className="mt-0 mb-0 text-[12px] leading-snug text-ink-soft">
              {conCuentas
                ? 'Reparte a los que vienen cargados entre las mesas, para que el dinero no se quede todo en una.'
                : 'Para el cambio de media noche: apunta abajo, a ojo, cuánto trae cada quien y se enciende.'}
            </p>
          </>
        )}

        {sorteo.ronda > 0 && (
          <p className="mt-2 mb-0 text-[12px] text-ink-soft">
            {sorteo.ronda === 1 ? 'Sorteado una vez.' : `Sorteado ${sorteo.ronda} veces.`} Esto vive
            en tu teléfono: mándalo al grupo para que lo vean todos.
          </p>
        )}
      </section>

      {/* Las mesas, una tarjeta cada una. */}
      {mesas.map((mesa, i) => (
        <section key={i} className="panel">
          <p className="panel-title">
            <span>{ordinal[i] ?? `Mesa ${i + 1}`}</span>
            <b className="font-display text-[13px] text-ink-soft">
              {mesa.length} {mesa.length === 1 ? 'jugador' : 'jugadores'}
              {conCuentas && ` · ${money(loQueTrae(mesa, sorteo.trae))}`}
            </b>
          </p>
          {mesa.length === 0 ? (
            <p className="mt-0 mb-0 text-[12.5px] text-ink-soft">Vacía.</p>
          ) : (
            <ul className="m-0 list-none p-0">
              {mesa.map((id) => {
                const p = quien(id)!
                return (
                  <li
                    key={id}
                    className="flex items-center gap-2 border-b border-dashed border-paper-line py-2 last:border-b-0"
                  >
                    <Cara nombre={p.nombre} foto={p.foto} size={26} />
                    <b className="min-w-0 flex-1 truncate text-[14px] text-ink">{p.nombre}</b>
                    {conCuentas && (
                      <span className="shrink-0 font-display text-[14px] text-ink-soft tabular-nums">
                        {sorteo.trae[id] ? money(sorteo.trae[id]) : '—'}
                      </span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
        </section>
      ))}

      {sinMesa.length > 0 && yaHay && (
        <section className="panel ring-1 ring-marca/30">
          <p className="panel-title">
            <span>Llegaron después del sorteo</span>
          </p>
          <p className="mt-0 mb-2 text-[12.5px] leading-snug text-ink-soft">
            {sinMesa.map((p) => p.nombre).join(', ')}
            {sinMesa.length === 1 ? ' no tiene mesa.' : ' no tienen mesa.'} Vuelve a sortear para
            acomodarlos.
          </p>
        </section>
      )}

      {/* Lo que trae cada quien, para el cambio de media noche. */}
      {puedeEditar && (
        <section className="panel">
          <p className="panel-title">
            <span>Qué trae cada quien</span>
          </p>
          <p className="mt-0 mb-3 text-[12.5px] leading-snug text-ink-soft">
            A ojo y en dinero, no ficha por ficha. No tiene que cuadrar al peso: lo que arruina una
            mesa es que de un lado haya el triple.
          </p>
          <ul className="m-0 list-none p-0">
            {participaciones.map((p) => (
              <li key={p.id} className="mb-2 flex items-center gap-2 last:mb-0">
                <Cara nombre={p.nombre} foto={p.foto} size={24} />
                <b className="min-w-0 flex-1 truncate text-[13.5px] text-ink">{p.nombre}</b>
                <div className="flex w-[118px] shrink-0 items-center rounded-[10px] border border-paper-line bg-white px-2.5">
                  <span className="font-bold text-ink-soft">$</span>
                  <NumInput
                    value={sorteo.trae[p.id] ?? 0}
                    showZero={!!sorteo.trae[p.id]}
                    mode="decimal"
                    placeholder="0"
                    aria-label={`Lo que trae ${p.nombre}`}
                    className="w-full border-none bg-transparent px-1 py-2 text-[16px] font-semibold outline-none"
                    onChange={(v) => apuntar(p.id, v)}
                  />
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      {yaHay && (
        <section className="panel">
          <p className="panel-title">
            <span>Mandar las mesas</span>
          </p>
          <ShareBlock datos={imagen} texto={texto} alt="Las mesas de la noche" />
        </section>
      )}
    </>
  )
}
