import { Banknote, ChevronRight, Flag, Trophy } from 'lucide-react'
import { useState } from 'react'
import Medalla from '../../components/Medalla'
import type { PartidaResumen, Temporada } from '../../lib/api'
import { signed } from '../../lib/money'
import { agruparPorTemporada, cierreDe, cuandoCorre, hoyAqui } from '../../lib/temporadas'

/*
 * Las noches de la liga, cada una bajo su temporada.
 *
 * La que se está jugando sale abierta y las que ya se cobraron, plegadas: siguen a un
 * toque, pero lo primero que se ve es lo de ahora. Una liga que no usa temporadas ve su
 * lista corrida, como siempre.
 */

function fechaLarga(iso: string) {
  const [a, m, d] = iso.split('-').map(Number)
  return new Date(a, m - 1, d).toLocaleDateString('es-MX', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function Lista({
  partidas,
  onAbrir,
}: {
  partidas: PartidaResumen[]
  onAbrir: (id: string) => void
}) {
  return (
    <ul className="m-0 mb-3 list-none p-0">
      {partidas.map((p) => (
        <li key={p.id}>
          <button
            type="button"
            onClick={() => onAbrir(p.id)}
            className="flex w-full cursor-pointer items-start gap-2.5 border-none border-b border-dashed border-paper-line bg-transparent px-0.5 py-3 text-left last:border-b-0"
          >
            {p.tipo === 'torneo' ? (
              <Trophy size={17} className="shrink-0 text-marca-tinta" strokeWidth={2.3} />
            ) : (
              <Banknote size={17} className="shrink-0 text-marca-tinta" strokeWidth={2.3} />
            )}
            <span className="min-w-0 flex-1">
              <b className="block truncate text-[15px] text-ink">
                {p.nombre || fechaLarga(p.fecha)}
              </b>
              <span className="block text-xs text-ink-soft">
                {p.nombre ? `${fechaLarga(p.fecha)} · ` : ''}
                {p.jugadores} {p.jugadores === 1 ? 'jugador' : 'jugadores'}
                {p.estado === 'abierta' && ' · en juego'}
              </span>

              {/* Cómo quedó esa noche, sin tener que entrar a verla. */}
              {p.podio && p.podio.length > 0 && (
                <span className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
                  {p.podio.map((q) => (
                    <span key={q.usuarioId} className="flex items-center gap-1">
                      <Medalla lugar={q.lugar} size={13} />
                      <span className="max-w-[86px] truncate text-[12px] font-semibold text-ink">
                        {q.nombre}
                      </span>
                      <span
                        className={`text-[12px] font-bold tabular-nums ${
                          q.resultado > 0
                            ? 'text-win'
                            : q.resultado < 0
                              ? 'text-loss'
                              : 'text-ink-soft'
                        }`}
                      >
                        {signed(q.resultado)}
                      </span>
                    </span>
                  ))}
                </span>
              )}
            </span>
            <ChevronRight size={18} className="shrink-0 text-ink-soft/45" />
          </button>
        </li>
      ))}
    </ul>
  )
}

export default function PartidasPorTemporada({
  partidas,
  temporadas,
  onAbrir,
  onVerTabla,
  onCerrar,
}: {
  partidas: PartidaResumen[]
  temporadas: Temporada[]
  onAbrir: (id: string) => void
  onVerTabla: (temporadaId: string) => void
  /** Sólo para admins. */
  onCerrar?: (t: Temporada) => void
}) {
  /* Lo que se tocó a mano; lo demás sigue la regla de abajo. */
  const [tocados, setTocados] = useState<Record<string, boolean>>({})

  if (temporadas.length === 0) return <Lista partidas={partidas} onAbrir={onAbrir} />

  const hoy = hoyAqui()
  const grupos = agruparPorTemporada(partidas, temporadas, hoy)
  const hayEnCurso = grupos.some((g) => g.enCurso)

  return (
    <div className="mb-3">
      {grupos.map((g, i) => {
        const t = g.temporada
        const id = t?.id ?? 'sueltas'
        /* Abierta la de ahora —o la última, si hoy no corre ninguna— y cualquiera con una
           noche a medias, que esa no se puede esconder. */
        const abierto =
          tocados[id] ??
          (g.enCurso || (!hayEnCurso && i === 0) || g.partidas.some((p) => p.estado === 'abierta'))
        const n = g.partidas.length

        return (
          <section key={id} className="border-b border-paper-line last:border-b-0">
            <button
              type="button"
              aria-expanded={abierto}
              onClick={() => setTocados((m) => ({ ...m, [id]: !abierto }))}
              className="flex w-full cursor-pointer items-center gap-2.5 border-none bg-transparent px-0.5 py-3 text-left"
            >
              <span className="min-w-0 flex-1">
                <b className="block truncate font-display text-[18px] leading-tight text-ink">
                  {t ? t.nombre : 'Fuera de temporada'}
                </b>
                <span className="block text-[12px] text-ink-soft">
                  {n === 0 ? 'Sin partidas todavía' : `${n} ${n === 1 ? 'partida' : 'partidas'}`}
                  {t && ` · ${cuandoCorre(t)}`}
                </span>
              </span>
              <ChevronRight
                size={18}
                strokeWidth={2.4}
                className={`shrink-0 text-ink-soft transition-transform ${abierto ? 'rotate-90' : ''}`}
              />
            </button>

            {abierto && (
              <>
                {n > 0 && <Lista partidas={g.partidas} onAbrir={onAbrir} />}
                {t && !g.enCurso && (
                  <button
                    type="button"
                    className="btn btn-ghost mb-3"
                    onClick={() => onVerTabla(t.id)}
                  >
                    <Trophy size={16} strokeWidth={2.4} />
                    Ver cómo quedó
                  </button>
                )}
                {t && onCerrar && cierreDe(t, partidas, temporadas, hoy) && (
                  <button type="button" className="btn btn-ghost mb-3" onClick={() => onCerrar(t)}>
                    <Flag size={16} strokeWidth={2.4} />
                    Cerrar temporada
                  </button>
                )}
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
