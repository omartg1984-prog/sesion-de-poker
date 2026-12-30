import { ChevronRight, Loader2, MessageCircle, RotateCcw, Share2, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import Avatar from '../../components/Avatar'
import Logo from '../../components/Logo'
import type { Liga as LigaEntera, TablaPosiciones, Temporada } from '../../lib/api'
import { dibujarWrap } from '../../lib/imagenWrap'
import { compartirTextoNativo, esNativo } from '../../lib/nativo'
import { compartirLienzo } from '../../lib/shareImage'
import { cuandoCorre } from '../../lib/temporadas'
import {
  armarWrap,
  conSigno,
  juntar,
  linkDelWrap,
  mensajeDelWrap,
  wrapListo,
  type Carta,
  type Raya,
  type Wrap as DatosWrap,
} from '../../lib/wrap'
import { useApp } from '../../store/app'

/*
 * El wrap de la temporada, en historias.
 *
 * Es una baraja: cada historia cae a la mesa como carta, con su número en las esquinas, y
 * se acaba en el As, que es el campeón. Se pasa tocando —a la izquierda regresa— y si
 * nadie toca, avanza sola. Dejar el dedo puesto la detiene.
 */

const SEGUNDOS = 7

type Liga = Pick<LigaEntera, 'id' | 'nombre' | 'foto'>

/** Cómo se llama y de cuándo a cuándo corrió. */
export const nombreDelWrap = (t: Temporada | null) => ({
  nombre: t?.nombre ?? 'Toda la historia',
  corre: t?.hasta ? cuandoCorre(t) : '',
})

/** Manda al chat el link que lo abre sin cuenta. */
export async function mandarWrap(liga: Liga, temporada: Temporada | null) {
  const link = linkDelWrap(window.location.origin, liga.id, temporada?.id ?? null)
  const texto = mensajeDelWrap(liga.nombre, temporada?.nombre ?? null, link)
  try {
    /* En el APK, la hoja del teléfono: el WebView no sabe abrir otra app por su cuenta. */
    if (esNativo()) await compartirTextoNativo(texto, liga.nombre)
    else window.open(`https://wa.me/?text=${encodeURIComponent(texto)}`, '_blank', 'noopener')
  } catch {
    useApp.getState().avisar('No se pudo abrir WhatsApp')
  }
}

type Tono = 'papel' | 'rojo' | 'negro'

const TONOS: Record<Tono, { carta: string; suave: string; gana: string; pierde: string }> = {
  papel: {
    carta: 'bg-paper text-ink',
    suave: 'text-ink-soft',
    gana: 'text-win',
    pierde: 'text-loss',
  },
  rojo: { carta: 'bg-marca text-white', suave: 'text-white', gana: '', pierde: '' },
  negro: {
    carta: 'bg-noche text-white ring-1 ring-white/15',
    suave: 'text-tiza',
    gana: 'text-win-alto',
    pierde: 'text-loss-alto',
  },
}

const VESTIDO: Record<Carta['id'], { tono: Tono; palo: string }> = {
  numeros: { tono: 'papel', palo: '♠' },
  cara: { tono: 'rojo', palo: '♦' },
  fiel: { tono: 'papel', palo: '♥' },
  palazo: { tono: 'negro', palo: '♣' },
  batacazo: { tono: 'papel', palo: '♠' },
  recompras: { tono: 'rojo', palo: '♦' },
  racha: { tono: 'papel', palo: '♥' },
  duelo: { tono: 'negro', palo: '♠' },
  carrera: { tono: 'negro', palo: '♣' },
  remontada: { tono: 'papel', palo: '♦' },
  cajero: { tono: 'rojo', palo: '♦' },
  dinero: { tono: 'negro', palo: '♣' },
  campeon: { tono: 'rojo', palo: '♥' },
}

const sinMovimiento = () =>
  typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches

/** Con el selector de texto pegado para que el teléfono no lo vuelva emoji. */
const Palo = ({ p }: { p: string }) => (
  <span>{p + '\uFE0E'}</span>
)

/** Una cifra que sube desde cero. */
function Contador({ hasta, escribir }: { hasta: number; escribir: (n: number) => string }) {
  const [n, setN] = useState(() => (sinMovimiento() ? hasta : 0))
  useEffect(() => {
    if (sinMovimiento()) return
    const inicio = performance.now()
    let cuadro = 0
    const paso = (t: number) => {
      const x = Math.min(1, Math.max(0, (t - inicio) / 1100))
      setN(x === 1 ? hasta : hasta * (1 - (1 - x) ** 4))
      if (x < 1) cuadro = requestAnimationFrame(paso)
    }
    cuadro = requestAnimationFrame(paso)
    return () => cancelAnimationFrame(cuadro)
  }, [hasta])
  return <>{escribir(n)}</>
}

/** La esquina de la carta. Va dos veces: arriba, y de cabeza abajo. */
function Esquina({ rango, palo, abajo, tono }: { rango: string; palo: string; abajo?: boolean; tono: Tono }) {
  const roja = tono === 'papel' && (palo === '♥' || palo === '♦')
  return (
    <span
      aria-hidden
      className={`absolute flex w-9 flex-col items-center font-display leading-none font-bold ${
        abajo ? 'right-3.5 bottom-4 rotate-180' : 'top-4 left-3.5'
      } ${roja ? 'text-marca' : ''}`}
    >
      <span className="text-[34px]">{rango}</span>
      <span className="-mt-1 text-[24px]">
        <Palo p={palo} />
      </span>
    </span>
  )
}

const COLORES = ['#ff5560', '#4fc785', '#f4f1ec', '#e8b44c']

/** El saldo acumulado de los cuatro primeros, noche por noche. */
function Carrera({ rayas }: { rayas: Raya[] }) {
  const W = 300
  const H = 170
  const todos = rayas.flatMap((r) => r.serie).concat(0)
  const min = Math.min(...todos)
  const max = Math.max(...todos)
  const y = (v: number) => H - 6 - ((v - min) / (max - min || 1)) * (H - 12)
  const n = Math.max(...rayas.map((r) => r.serie.length))
  const x = (i: number) => 3 + (i / Math.max(1, n - 1)) * (W - 6)
  return (
    <div className="mt-5 w-full">
      <svg viewBox={`0 0 ${W} ${H}`} className="block w-full overflow-visible" role="img"
        aria-label={`Saldo acumulado de ${juntar(rayas.map((r) => r.nombre))}`}>
        <line x1="0" x2={W} y1={y(0)} y2={y(0)} stroke="rgba(255,255,255,.35)" strokeDasharray="3 4" />
        {rayas.map((r, k) => (
          <polyline
            key={r.id}
            points={r.serie.map((v, i) => `${x(i)},${y(v)}`).join(' ')}
            fill="none"
            stroke={COLORES[k]}
            strokeWidth="3"
            strokeLinejoin="round"
            strokeLinecap="round"
            pathLength={1}
            strokeDasharray="1"
            style={{ animation: `trazar 1.8s ${0.35 + k * 0.12}s ease-out both` }}
          />
        ))}
      </svg>
      <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-x-4 gap-y-1.5 p-0 text-left">
        {rayas.map((r, k) => (
          <li key={r.id} className="flex min-w-0 items-center gap-2 text-[14px] font-semibold">
            <span className="h-1 w-4 shrink-0 rounded-full" style={{ background: COLORES[k] }} />
            <span className="truncate">{r.nombre}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

function CaraDeCarta({ c }: { c: Carta }) {
  const { tono, palo } = VESTIDO[c.id]
  const t = TONOS[tono]
  const { valor, formato } = c.cifra
  const esCampeon = c.id === 'campeon'
  const color =
    formato === 'saldo' && typeof valor === 'number' ? (valor > 0 ? t.gana : t.pierde) : ''
  const dinero = (n: number) =>
    formato === 'saldo' ? conSigno(n) : '$' + Math.round(n).toLocaleString('es-MX')

  return (
    <div className={`relative h-full overflow-hidden rounded-[22px] ${t.carta}`}>
      <Esquina rango={c.rango} palo={palo} tono={tono} />
      <Esquina rango={c.rango} palo={palo} tono={tono} abajo />
      <div className="flex h-full flex-col items-center justify-center px-7 py-20 text-center">
        <h2 className="m-0 font-display text-[clamp(26px,7.4vw,32px)] leading-[1.05] font-bold text-balance">
          {c.titulo}
        </h2>

        {c.gente.length > 0 && (
          <>
            <div className="mt-5 flex justify-center -space-x-3">
              {c.gente.slice(0, 4).map((p) => (
                <Avatar
                  key={p.id}
                  foto={p.foto}
                  nombre={p.nombre}
                  size={esCampeon ? 132 : c.gente.length > 2 ? 68 : 92}
                  oscuro={tono !== 'papel'}
                  className={
                    tono === 'rojo'
                      ? '!bg-marca-tinta !ring-4 !ring-white'
                      : tono === 'negro'
                        ? '!bg-[#3a2a31] !ring-4 !ring-noche'
                        : '!bg-paper-line ring-4 ring-paper'
                  }
                />
              ))}
            </div>
            <p
              className={`m-0 mt-3 max-w-full font-display leading-none font-bold break-words ${
                esCampeon ? 'text-[clamp(40px,13vw,58px)]' : 'text-[26px]'
              }`}
            >
              {c.id === 'duelo'
                ? `${c.gente[0].nombre} vs. ${c.gente[1].nombre}`
                : juntar(c.gente.map((p) => p.nombre))}
            </p>
          </>
        )}

        <p
          className={`m-0 mt-5 font-display leading-[.95] font-bold tabular-nums ${color} ${
            esCampeon || c.rayas ? 'text-[38px]' : 'text-[clamp(50px,16.5vw,72px)]'
          }`}
        >
          {typeof valor === 'number' ? <Contador hasta={valor} escribir={dinero} /> : valor}
        </p>

        {c.rayas && <Carrera rayas={c.rayas} />}

        <p className={`m-0 mt-5 max-w-[30ch] text-[15px] leading-normal text-pretty ${t.suave}`}>
          {c.pie}
        </p>
      </div>
    </div>
  )
}

/** El dorso de la baraja: es la portada. */
function Portada({ liga, nombre, corre }: { liga: Liga; nombre: string; corre: string }) {
  return (
    <div className="relative h-full overflow-hidden rounded-[22px] bg-marca p-3 text-white">
      <div className="flex h-full flex-col items-center justify-center rounded-[14px] border-2 border-white/55 px-6 text-center">
        {liga.foto ? (
          <Avatar foto={liga.foto} nombre={liga.nombre} size={120} className="ring-4 ring-white" />
        ) : (
          <Logo size={150} />
        )}
        <h2 className="m-0 mt-6 font-display text-[clamp(38px,12vw,54px)] leading-[.95] font-bold text-balance uppercase">
          {liga.nombre}
        </h2>
        <p className="m-0 mt-4 text-[17px] font-semibold">{nombre}</p>
        {corre && <p className="m-0 mt-1 text-[14px]">{corre}</p>}
        <p className="m-0 mt-10 text-[15px] font-semibold">Toca para repartir</p>
      </div>
    </div>
  )
}

function Final({
  datos,
  ocupado,
  onInvitar,
  onCompartir,
  onOtraVez,
}: {
  datos: DatosWrap
  ocupado: boolean
  onInvitar: (() => void) | null
  onCompartir: () => void
  onOtraVez: () => void
}) {
  const { podio, renglones } = datos.resumen
  return (
    <div className="flex h-full flex-col overflow-y-auto rounded-[22px] bg-paper px-5 py-6 text-ink">
      <h2 className="m-0 font-display text-[30px] leading-none font-bold">Así quedó la mesa</h2>
      <ol className="m-0 mt-4 list-none p-0">
        {podio.map((p, i) => (
          <li key={p.id} className="flex items-center gap-3 border-b border-paper-line py-2.5">
            <span className="w-6 font-display text-[20px] font-bold text-ink-soft">{i + 1}º</span>
            <Avatar foto={p.foto} nombre={p.nombre} size={i === 0 ? 46 : 36} />
            <span className="min-w-0 flex-1">
              <b className={`block truncate font-display ${i === 0 ? 'text-[24px]' : 'text-[19px]'} leading-tight`}>
                {p.nombre}
              </b>
              <span className="block text-[13px] text-ink-soft">
                {String(p.puntos).replace('-', '−')} puntos
              </span>
            </span>
            <span
              className={`font-display text-[20px] font-bold tabular-nums ${p.balance >= 0 ? 'text-win' : 'text-loss'}`}
            >
              {conSigno(p.balance)}
            </span>
          </li>
        ))}
      </ol>
      <dl className="m-0 mt-3 mb-5">
        {renglones.map((r) => (
          <div key={r.etiqueta} className="flex items-baseline gap-2 py-[5px] text-[13.5px]">
            <dt className="w-[116px] shrink-0 text-ink-soft">{r.etiqueta}</dt>
            <dd className="m-0 min-w-0 flex-1 truncate font-semibold">{r.quien}</dd>
            <dd className="m-0 shrink-0 font-bold tabular-nums">{r.valor}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-auto flex flex-col gap-2">
        {onInvitar && (
          <button type="button" className="btn btn-share" onClick={onInvitar}>
            <MessageCircle size={17} strokeWidth={2.4} />
            Mandar por WhatsApp
          </button>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            className={`btn px-2 ${onInvitar ? 'btn-ghost' : 'btn-share'}`}
            disabled={ocupado}
            onClick={onCompartir}
          >
            {ocupado ? (
              <Loader2 size={16} className="animate-spin" />
            ) : (
              <Share2 size={16} strokeWidth={2.4} />
            )}
            Imagen
          </button>
          <button type="button" className="btn btn-ghost px-2" onClick={onOtraVez}>
            <RotateCcw size={16} strokeWidth={2.4} />
            Ver otra vez
          </button>
        </div>
      </div>
    </div>
  )
}

export function Wrap({
  datos,
  liga,
  nombre,
  corre,
  onInvitar,
  onCerrar,
}: {
  datos: DatosWrap
  liga: Liga
  nombre: string
  corre: string
  /** Null cuando la liga todavía no lo puede ver: no hay a qué invitarlos. */
  onInvitar: (() => void) | null
  onCerrar: () => void
}) {
  const avisar = useApp((s) => s.avisar)
  const total = datos.cartas.length + 2
  const [i, setI] = useState(0)
  const [quieta, setQuieta] = useState(false)
  const [ocupado, setOcupado] = useState(false)
  const bajo = useRef(0)
  const caja = useRef<HTMLDivElement>(null)
  /* Sin animaciones la barra "terminaría" al instante y se irían todas las cartas de
     golpe: a quien pidió menos movimiento se le deja pasar a mano. */
  const [sola] = useState(() => !sinMovimiento())

  const ir = (n: number) => setI(Math.max(0, Math.min(total - 1, n)))

  useEffect(() => {
    const antes = document.activeElement as HTMLElement | null
    const scroll = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    caja.current?.focus()
    return () => {
      document.body.style.overflow = scroll
      antes?.focus?.()
    }
  }, [])

  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onCerrar()
      else if (e.key === 'ArrowRight') setI((n) => Math.min(total - 1, n + 1))
      else if (e.key === 'ArrowLeft') setI((n) => Math.max(0, n - 1))
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [onCerrar, total])

  const compartir = async () => {
    if (ocupado) return
    setOcupado(true)
    try {
      const cv = await dibujarWrap({ liga: liga.nombre, temporada: nombre, resumen: datos.resumen })
      const r = await compartirLienzo(cv, 'temporada-onlycards.png', `${liga.nombre}: ${nombre}`)
      if (r === 'descargada') avisar('Imagen descargada')
    } catch {
      avisar('No se pudo hacer la imagen')
    } finally {
      setOcupado(false)
    }
  }

  const ultima = i === total - 1

  return createPortal(
    <div
      ref={caja}
      role="dialog"
      aria-modal="true"
      aria-label={`Resumen de la temporada ${nombre}`}
      tabIndex={-1}
      className="fixed inset-0 z-50 flex justify-center bg-noche-honda outline-none select-none"
      style={{ WebkitTouchCallout: 'none' }}
    >
      <div className="flex h-full max-h-[860px] w-full max-w-[440px] flex-col self-center px-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))]">
        <div className="mb-1 flex gap-1" aria-hidden>
          {Array.from({ length: total }, (_, n) => (
            <span key={n} className="h-[3px] flex-1 overflow-hidden rounded-full bg-white/25">
              {(n < i || (n === i && (!sola || ultima))) && <span className="block h-full bg-white" />}
              {n === i && sola && !ultima && (
                <span
                  key={`b${i}`}
                  className="block h-full origin-left bg-white"
                  style={{
                    animation: `llenar ${SEGUNDOS}s linear both`,
                    animationPlayState: quieta ? 'paused' : 'running',
                  }}
                  onAnimationEnd={() => ir(i + 1)}
                />
              )}
            </span>
          ))}
        </div>
        <div className="mb-1 flex items-center justify-between">
          <span className="truncate pl-1 text-[13px] font-semibold text-tiza">{nombre}</span>
          <button
            type="button"
            onClick={onCerrar}
            aria-label="Cerrar el resumen"
            className="flex h-11 w-11 shrink-0 cursor-pointer items-center justify-center rounded-full border-none bg-transparent text-white active:scale-90"
          >
            <X size={22} strokeWidth={2.4} />
          </button>
        </div>

        <div
          className="relative min-h-0 flex-1"
          style={{ touchAction: ultima ? 'auto' : 'none' }}
          onContextMenu={(e) => e.preventDefault()}
          onPointerDown={() => {
            bajo.current = performance.now()
            setQuieta(true)
          }}
          onPointerUp={() => setQuieta(false)}
          onPointerCancel={() => setQuieta(false)}
          onPointerLeave={() => setQuieta(false)}
          onClick={(e) => {
            /* En la última los toques son de los botones; y soltar después de tenerla
               detenida no es pasar de carta. */
            if (ultima || performance.now() - bajo.current > 350) return
            const r = e.currentTarget.getBoundingClientRect()
            ir(e.clientX - r.left < r.width * 0.3 ? i - 1 : i + 1)
          }}
        >
          <div
            key={i}
            aria-live="polite"
            className="absolute inset-0"
            style={{ animation: 'repartir .42s cubic-bezier(.2,.85,.25,1) both' }}
          >
            {i === 0 ? (
              <Portada liga={liga} nombre={nombre} corre={corre} />
            ) : ultima ? (
              <Final
                datos={datos}
                ocupado={ocupado}
                onInvitar={onInvitar}
                onCompartir={() => void compartir()}
                onOtraVez={() => ir(0)}
              />
            ) : (
              <CaraDeCarta c={datos.cartas[i - 1]} />
            )}
          </div>
        </div>
      </div>
    </div>,
    document.body,
  )
}

/** El botón que lo abre, en la liga. No sale si todavía no hay temporada que contar. */
export default function InvitacionAlWrap({
  tabla,
  liga,
  soyAdmin,
}: {
  tabla: TablaPosiciones
  liga: Liga
  soyAdmin: boolean
}) {
  const [abierto, setAbierto] = useState(false)
  const datos = useMemo(() => armarWrap(tabla), [tabla])
  const temporada = tabla.temporadas.find((t) => t.id === tabla.temporada) ?? null
  const listo = wrapListo(temporada, new Date().toISOString().slice(0, 10))
  if (!datos || (!listo && !soyAdmin)) return null

  /* "Siempre", en una liga con temporadas, incluye la que se está jugando: ésa se mira
     desde adentro y no tiene link. */
  const conLink = listo && (temporada !== null || tabla.temporadas.length === 0)
  const { nombre, corre } = nombreDelWrap(temporada)
  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto(true)}
        className="mb-3.5 flex w-full cursor-pointer items-center gap-3 rounded-xl border-none bg-marca px-4 py-3.5 text-left text-white active:scale-[.99]"
      >
        <Logo size={44} />
        <span className="min-w-0 flex-1">
          <b className="block font-display text-[21px] leading-tight">Así se jugó la temporada</b>
          <span className="block text-[12.5px] leading-snug">
            {!listo
              ? 'Por ahora sólo lo ven los admins: ponle fecha de cierre a la temporada para abrirlo a todos.'
              : tabla.partidasAbiertas > 0
                ? 'Falta cerrar una partida; al cerrarla entra en la cuenta.'
                : `${nombre}, carta por carta`}
          </span>
        </span>
        <ChevronRight size={20} className="shrink-0" />
      </button>
      {abierto && (
        <Wrap
          datos={datos}
          liga={liga}
          nombre={nombre}
          corre={corre}
          onInvitar={conLink ? () => void mandarWrap(liga, temporada) : null}
          onCerrar={() => setAbierto(false)}
        />
      )}
    </>
  )
}
