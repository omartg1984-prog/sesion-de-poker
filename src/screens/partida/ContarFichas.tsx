import { AlertTriangle, Check, Delete, Minus, Pencil, Plus, X } from 'lucide-react'
import { useEffect, useReducer, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Chip from '../../components/Chip'
import { api } from '../../lib/api'
import {
  guardarBorrador,
  leerBorrador,
  olvidarBorrador,
  sinFichas,
  teclear,
  type Conteo,
  type Tecla,
} from '../../lib/conteo'
import { deMayorAMenor } from '../../lib/fichas'
import { num } from '../../lib/money'
import { conAviso } from '../../store/app'
import type { ChipColor, Chips } from '../../store/types'

/*
 * Contar las fichas de alguien.
 *
 * Un jugador a la vez y a pantalla completa, con el teclado de la app y no el del
 * teléfono: el del teléfono tapaba las casillas, y el cero que ya estaba escrito
 * convertía un 4 en 40 según dónde cayera el cursor. Aquí no hay cursor: la primera
 * tecla reemplaza y "Siguiente" pasa a la ficha que sigue.
 *
 * Nada sale del teléfono hasta que se guarda. Antes se iba mandando mientras se tecleaba
 * y un conteo a medias ya contaba como hecho para los demás.
 */

export interface PorContar {
  id: string
  nombre: string
  fichas: Chips
  contado: boolean
}

interface PropsComunes {
  colores: ChipColor[]
  /** Cómo se escribe lo que vale el montón: pesos en cash, puntos en tornecash. */
  formato: (n: number) => string
}

const totalDe = (colores: ChipColor[], fichas: Chips) =>
  colores.reduce((t, c) => t + num(fichas[c.key]) * num(c.value), 0)

/** Cómo van las de un color en toda la mesa. */
const loQueFalta = (n: number) =>
  n === 0 ? 'completas' : n > 0 ? `${n === 1 ? 'falta' : 'faltan'} ${n}` : `${n === -1 ? 'sobra' : 'sobran'} ${-n}`

/* ------------------------------------------------------------------ en la tarjeta */

/** Lo contado, en un renglón, y el botón para contarlas o corregirlas. */
export function FichasContadas({
  jugador,
  colores,
  deshabilitado,
  onContar,
}: {
  jugador: PorContar
  colores: ChipColor[]
  deshabilitado: boolean
  onContar: () => void
}) {
  const orden = deMayorAMenor(colores)
  const aMedias = !deshabilitado && leerBorrador(jugador.id, jugador.fichas) !== null

  return (
    <>
      {jugador.contado && (
        <div
          className="mt-2 mb-3 grid items-start gap-1"
          style={{ gridTemplateColumns: `repeat(${orden.length}, minmax(0, 1fr))` }}
        >
          {orden.map((c) => (
            <span
              key={c.key}
              className={`flex min-w-0 flex-col items-center ${num(jugador.fichas[c.key]) ? '' : 'opacity-35'}`}
            >
              <Chip color={c} size={orden.length > 6 ? 22 : 28} />
              <b className="font-display text-[16px] leading-tight text-ink tabular-nums">
                {num(jugador.fichas[c.key])}
              </b>
            </span>
          ))}
        </div>
      )}
      {!deshabilitado && (
        <button
          type="button"
          className={`btn ${jugador.contado && !aMedias ? 'btn-ghost' : 'btn-marca'} mt-1`}
          onClick={onContar}
        >
          {jugador.contado && !aMedias && <Pencil size={15} strokeWidth={2.5} />}
          {aMedias ? 'Seguir contando' : jugador.contado ? 'Corregir conteo' : 'Contar fichas'}
        </button>
      )}
    </>
  )
}

/* ------------------------------------------------------------------ la pantalla */

const tecla =
  'flex h-[clamp(44px,7.4dvh,58px)] cursor-pointer items-center justify-center rounded-xl border-none bg-white font-display text-[26px] font-bold text-ink active:bg-paper-line disabled:opacity-35'

function Jugador({
  jugador,
  cual,
  cuantos,
  sigue,
  colores,
  formato,
  disponibles,
  salieron,
  onGuardado,
  onSalir,
}: PropsComunes & {
  jugador: PorContar
  cual: number
  cuantos: number
  /** A quién le toca después, si falta alguien. */
  sigue: PorContar | null
  /** Cuántas de cada color puede tener éste: las que salieron menos las de los demás. */
  disponibles: Record<string, number>
  /** Cuántas de cada color salieron de la caja en toda la noche. */
  salieron: Record<string, number>
  onGuardado: (siguiente: string | null) => void
  onSalir: () => void
}) {
  const orden = deMayorAMenor(colores)
  const llaves = orden.map((c) => c.key)
  /* Lo que decía el servidor al abrir. Si cambia mientras se cuenta, no se pisa nada de
     lo que se lleva tecleado. */
  const [base] = useState(jugador.fichas)
  const [c, dar] = useReducer(
    (estado: Conteo, t: Tecla) => teclear(estado, t, llaves),
    null,
    (): Conteo => ({ fichas: leerBorrador(jugador.id, base) ?? base, en: 0, nueva: true }),
  )
  const [guardando, setGuardando] = useState(false)
  const filas = useRef<(HTMLButtonElement | null)[]>([])

  useEffect(() => guardarBorrador(jugador.id, base, c.fichas), [jugador.id, base, c.fichas])

  useEffect(() => {
    if (c.en !== null) filas.current[c.en]?.scrollIntoView({ block: 'nearest' })
  }, [c.en])

  const guardar = async (siguiente: string | null) => {
    if (guardando) return
    setGuardando(true)
    /* Todas las llaves y no sólo las tocadas: un cero contado también es un conteo. */
    const fichasFinal = Object.fromEntries(llaves.map((k) => [k, num(c.fichas[k])]))
    const r = await conAviso(() => api.guardarParticipacion(jugador.id, { fichasFinal }))
    setGuardando(false)
    if (!r) return
    olvidarBorrador(jugador.id)
    onGuardado(siguiente)
  }

  /* Con teclado de verdad, en la computadora, también. */
  useEffect(() => {
    const alTeclear = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return
      if (/^\d$/.test(e.key)) dar({ tipo: 'numero', n: Number(e.key) })
      else if (e.key === 'Backspace') dar({ tipo: 'borrar' })
      else if (e.key === 'Escape') onSalir()
      else if (e.key === 'Enter' && c.en !== null) {
        e.preventDefault()
        dar({ tipo: 'siguiente' })
      }
    }
    window.addEventListener('keydown', alTeclear)
    return () => window.removeEventListener('keydown', alTeclear)
  }, [c.en, onSalir])

  const total = totalDe(orden, c.fichas)
  const deMas = orden.filter((x) => num(c.fichas[x.key]) > Math.max(0, disponibles[x.key] ?? 0))
  const activa = c.en === null ? null : orden[c.en]
  const ultima = c.en === orden.length - 1

  return (
    <>
      <div className="flex items-center gap-2 px-4 pt-[max(0.5rem,env(safe-area-inset-top))]">
        <div className="min-w-0 flex-1">
          <h2 className="m-0 truncate font-display text-[24px] leading-tight font-bold text-ink">
            {jugador.nombre}
          </h2>
          <p className="m-0 text-[12.5px] text-ink-soft">
            Jugador {cual} de {cuantos}
          </p>
        </div>
        <b
          className="shrink-0 font-display text-[32px] leading-none text-ink tabular-nums"
          aria-live="polite"
          aria-label={`Lleva ${formato(total)}`}
        >
          {formato(total)}
        </b>
        <button
          type="button"
          onClick={onSalir}
          aria-label="Salir del conteo"
          className="-mr-2 flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-ink-soft active:scale-90"
        >
          <X size={22} strokeWidth={2.5} />
        </button>
      </div>

      <ul className="m-0 mt-2 min-h-0 flex-1 list-none overflow-y-auto overscroll-contain border-y border-paper-line px-2 py-1">
        {orden.map((x, i) => {
          const n = num(c.fichas[x.key])
          const aqui = i === c.en
          const pasada = deMas.includes(x)
          /* Las que faltan en toda la mesa, ya descontando lo que se lleva tecleado. */
          const faltan = num(disponibles[x.key]) - n
          const sinUsar = faltan === 0 && n === 0 && num(salieron[x.key]) === 0
          const queda = sinUsar ? 'no salieron' : loQueFalta(faltan)
          return (
            <li key={x.key}>
              <button
                ref={(el) => {
                  filas.current[i] = el
                }}
                type="button"
                aria-current={aqui ? 'true' : undefined}
                aria-label={`${x.label}: ${n}, ${queda}`}
                onClick={() => dar({ tipo: 'ir', a: i })}
                className={`flex w-full cursor-pointer items-center gap-2.5 rounded-xl border-none px-2 py-1.5 text-left text-ink ${
                  aqui ? 'bg-white ring-2 ring-marca' : 'bg-transparent'
                }`}
              >
                <Chip color={x} size={34} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[15px] leading-tight">{x.label}</b>
                  <span className="block text-[12.5px] leading-snug text-ink-soft tabular-nums">
                    <span className="whitespace-nowrap">{formato(num(x.value))} c/u</span>
                    {' · '}
                    <b
                      className={`whitespace-nowrap ${
                        sinUsar ? 'font-normal' : faltan > 0 ? 'text-ink' : faltan === 0 ? 'text-win-tinta' : 'text-loss'
                      }`}
                    >
                      {queda}
                    </b>
                  </span>
                </span>
                <b
                  className={`min-w-[56px] rounded-lg px-2 text-center font-display text-[28px] leading-[1.25] tabular-nums ${
                    pasada ? 'text-loss' : n === 0 && !aqui ? 'text-ink-soft/50' : ''
                  } ${aqui && c.nueva ? 'bg-marca/15' : ''}`}
                >
                  {n}
                </b>
                <span
                  className={`w-[66px] shrink-0 text-right font-display text-[16px] font-bold tabular-nums ${
                    n > 0 ? 'text-ink' : 'text-ink-soft/50'
                  }`}
                >
                  {formato(n * num(x.value))}
                </span>
              </button>
            </li>
          )
        })}
      </ul>

      <div className="px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        {deMas.length > 0 && (
          <p
            role="status"
            className="m-0 mb-2 flex items-start gap-2 rounded-xl bg-loss/10 px-3 py-2 text-[13px] leading-snug font-semibold text-loss"
          >
            <AlertTriangle size={16} strokeWidth={2.5} className="mt-px shrink-0" />
            <span>
              {deMas
                .map((x) => {
                  const quedan = Math.max(0, disponibles[x.key] ?? 0)
                  return `${x.label}: ${quedan === 0 ? 'ya no queda ninguna' : quedan === 1 ? 'sólo queda 1' : `sólo quedan ${quedan}`} por contar`
                })
                .join('. ')}
              . Revisa el conteo.
            </span>
          </p>
        )}

        {activa ? (
          <div className="grid touch-manipulation grid-cols-4 gap-1.5 select-none">
            {[1, 2, 3].map((n) => (
              <button key={n} type="button" className={tecla} onClick={() => dar({ tipo: 'numero', n })}>
                {n}
              </button>
            ))}
            <button type="button" className={tecla} aria-label="Borrar" onClick={() => dar({ tipo: 'borrar' })}>
              <Delete size={24} strokeWidth={2.2} />
            </button>
            {[4, 5, 6].map((n) => (
              <button key={n} type="button" className={tecla} onClick={() => dar({ tipo: 'numero', n })}>
                {n}
              </button>
            ))}
            <button
              type="button"
              className={tecla}
              aria-label={`Una ${activa.label} más`}
              onClick={() => dar({ tipo: 'sumar', n: 1 })}
            >
              <Plus size={24} strokeWidth={2.6} />
            </button>
            {[7, 8, 9].map((n) => (
              <button key={n} type="button" className={tecla} onClick={() => dar({ tipo: 'numero', n })}>
                {n}
              </button>
            ))}
            <button
              type="button"
              className={tecla}
              aria-label={`Una ${activa.label} menos`}
              disabled={num(c.fichas[activa.key]) === 0}
              onClick={() => dar({ tipo: 'sumar', n: -1 })}
            >
              <Minus size={24} strokeWidth={2.6} />
            </button>
            {/* Para corregir una sola ficha no hay que pasar por todas las demás. */}
            <button
              type="button"
              className={`${tecla} !text-[16px]`}
              onClick={() => dar({ tipo: 'ir', a: null })}
            >
              Listo
            </button>
            <button type="button" className={tecla} onClick={() => dar({ tipo: 'numero', n: 0 })}>
              0
            </button>
            <button
              type="button"
              className={`${tecla} col-span-2 !bg-marca !text-[20px] !text-white active:!bg-marca-tinta`}
              onClick={() => dar({ tipo: 'siguiente' })}
            >
              {ultima ? 'Terminar' : 'Siguiente'}
            </button>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            <p className="m-0 text-center text-[13px] text-ink-soft">
              {sinFichas(c.fichas)
                ? `${jugador.nombre} se fue sin fichas. Si no es así, toca una para contarla.`
                : 'Revisa el total. Si algo no está bien, toca la ficha para corregirla.'}
            </p>
            {sigue && (
              <button
                type="button"
                className="btn btn-marca"
                disabled={guardando}
                onClick={() => void guardar(sigue.id)}
              >
                <Check size={17} strokeWidth={2.6} />
                <span className="truncate">
                  {guardando ? 'Guardando…' : `Guardar y contar a ${sigue.nombre}`}
                </span>
              </button>
            )}
            <button
              type="button"
              className={`btn ${sigue ? 'btn-ghost' : 'btn-marca'}`}
              disabled={guardando}
              onClick={() => void guardar(null)}
            >
              {!sigue && <Check size={17} strokeWidth={2.6} />}
              {guardando && !sigue ? 'Guardando…' : sigue ? 'Guardar y salir' : 'Guardar conteo'}
            </button>
          </div>
        )}
      </div>
    </>
  )
}

export default function ContarFichas({
  jugadores,
  contando,
  colores,
  formato,
  salieron,
  otros,
  onCambiar,
  onGuardado,
}: PropsComunes & {
  /** Los que siguen en la mesa, en el orden en que se ven. */
  jugadores: PorContar[]
  /** A quién se le cuenta. null = cerrada. */
  contando: string | null
  /** Cuántas fichas de cada color salieron de la caja. */
  salieron: Record<string, number>
  /** Lo contado a los que ya se cerraron. */
  otros: Chips[]
  onCambiar: (id: string | null) => void
  /** Para volver a pedir la partida: otro pudo haber contado mientras tanto. */
  onGuardado: () => void
}) {
  const i = jugadores.findIndex((j) => j.id === contando)
  const jugador = jugadores[i] ?? null
  const abierta = jugador !== null

  useEffect(() => {
    if (!abierta) return
    const previo = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previo
    }
  }, [abierta])

  if (!jugador) return null

  /* El que falta más cerca hacia abajo; si ya no hay, se da la vuelta a los de arriba. */
  const sigue =
    [...jugadores.slice(i + 1), ...jugadores.slice(0, i)].find((j) => !j.contado) ?? null

  const disponibles: Record<string, number> = {}
  for (const c of colores) {
    const ajenas = [
      ...otros,
      ...jugadores.filter((j) => j.id !== jugador.id).map((j) => j.fichas),
    ].reduce((t, f) => t + num(f[c.key]), 0)
    disponibles[c.key] = num(salieron[c.key]) - ajenas
  }

  return createPortal(
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Contar las fichas de ${jugador.nombre}`}
      className="fixed inset-0 z-50 flex justify-center bg-noche-honda"
    >
      <div className="flex h-full w-full max-w-[520px] flex-col bg-paper">
        <Jugador
          key={jugador.id}
          jugador={jugador}
          cual={i + 1}
          cuantos={jugadores.length}
          sigue={sigue}
          colores={colores}
          formato={formato}
          disponibles={disponibles}
          salieron={salieron}
          onGuardado={(siguiente) => {
            onGuardado()
            onCambiar(siguiente)
          }}
          onSalir={() => onCambiar(null)}
        />
      </div>
    </div>,
    document.body,
  )
}
