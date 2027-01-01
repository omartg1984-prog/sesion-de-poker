import { AlertTriangle, Check, RotateCcw } from 'lucide-react'
import { useState } from 'react'
import Medalla from '../../components/Medalla'
import NumInput from '../../components/NumInput'
import ShareBlock from '../../components/ShareBlock'
import Stepper from '../../components/Stepper'
import Premios from '../liga/Premios'
import RepartoDinero from './RepartoDinero'
import ContarFichas, { FichasContadas, type PorContar } from './ContarFichas'
import Inventario from './Inventario'
import { calcularCuadre } from './cuadre'
import { leerJson, type ConfigTorneo, type Participacion } from '../../lib/api'
import { money, num } from '../../lib/money'
import type { DatosTornecash } from '../../lib/shareImage'
import { avisosDe, bolsaDe, cuotaDeRecompra, puestoPor, tablaTornecash } from '../../lib/tornecash'
import type { ChipColor, Chips } from '../../store/types'
import {
  FichasDelJugador,
  InventarioUsado,
  ListaDeLaMesa,
  aplicarRepartoATodos,
  calcularRepartoPorConcepto,
  conceptosDeTorneo,
  idFila,
  manualesDe,
  mismoValorQue,
  type PropsPestana,
} from './comun'

export type PestanaTornecash = 'jugadores' | 'final' | 'resultado'

export const PESTANAS_TORNECASH: { id: PestanaTornecash; label: string }[] = [
  { id: 'jugadores', label: 'Registro' },
  { id: 'final', label: 'Cash out' },
  { id: 'resultado', label: 'Resultado' },
]

/**
 * Las fichas que salen de la caja en una noche de tornecash.
 *
 * Una por la entrada y una por cada recompra, cada entrega con su renglón: es lo que se
 * le pone en la mano al jugador en ese momento, no el montón de toda su noche.
 *
 * Vive aquí y se exporta porque la pantalla de arriba necesita el mismo reparto para
 * cuadrar las fichas que volvieron. Si cada una armara el suyo, un día dirían cosas
 * distintas.
 */
export function repartoDeTornecash(
  participaciones: Participacion[],
  colores: ChipColor[],
  torneo: ConfigTorneo,
) {
  const stack = num(torneo.stack)
  return calcularRepartoPorConcepto(participaciones, colores, (p) =>
    conceptosDeTorneo(p, stack, stack, 0),
  )
}

/** Los puntos se escriben pelones. No son pesos, y ponerles signo es la confusión. */
const puntos = (n: number) => Math.round(n).toLocaleString('es-MX')
const conSigno = (n: number) => (n >= 0 ? '+' : '−') + puntos(Math.abs(n))
const tonoPuntos = (n: number) => (n > 0 ? 'text-win' : n < 0 ? 'text-loss' : 'text-ink-soft')

/*
 * Una noche de tornecash.
 *
 * Se juega con puntos y se paga con dinero, y son dos cosas distintas que no se mezclan
 * en ningún renglón: los puntos dicen quién quedó dónde, y el dinero entra una sola vez
 * por la cuota y sale una sola vez por los premios.
 *
 * Por eso la tabla no trae pesos y la bolsa no trae puntos.
 */
export default function PartidaTornecash({
  pestana,
  datos,
  colores,
  puedeEditar,
  puedeContar,
  tocar,
  recargar,
  torneo,
  cambiarTorneo,
  onRedondeo,
}: PropsPestana & {
  pestana: PestanaTornecash
  torneo: ConfigTorneo
  cambiarTorneo: (t: ConfigTorneo) => void
  onRedondeo: (paso: number) => void
}) {
  /** A quién se le están contando las fichas ahora mismo. */
  const [contando, setContando] = useState<string | null>(null)

  const tabla = tablaTornecash(datos.participaciones, torneo, colores)
  const bolsa = bolsaDe(datos.participaciones, torneo)
  const avisos = avisosDe(datos.participaciones, torneo)

  const nombreDe = (id: string) => datos.participaciones.find((p) => p.id === id)?.nombre ?? ''
  const laDe = (p: Participacion) => tabla.find((x) => x.jugador.id === p.id)!

  const recompras = datos.participaciones.reduce((a, p) => a + num(p.rebuys), 0)
  const entradas = datos.participaciones.length

  /* ------------------------------------------------ registro: qué fichas darle a quién */
  if (pestana === 'jugadores') {
    const stack = num(torneo.stack)
    const conceptos = (q: Participacion) => conceptosDeTorneo(q, stack, stack, 0)
    const reparto = repartoDeTornecash(datos.participaciones, colores, torneo)

    return (
      <>
        <Resumen
          bolsa={bolsa}
          entradas={entradas}
          recompras={recompras}
          cerrados={datos.participaciones.filter((q) => q.cerrado_en).length}
        />

        <ListaDeLaMesa
          filas={datos.participaciones.map((q) => ({
            id: q.id,
            nombre: q.nombre,
            monto: laDe(q).puso,
          }))}
        />

        {datos.participaciones.map((p) => {
          /* Acomodar a mano un reparto toca sólo su concepto: corregir las fichas de
             una recompra no debe mover el stack que ya se entregó al empezar. */
          const guardarFichas = (clave: string) => (fichas: Chips | null) => {
            const manuales = { ...manualesDe(p) }
            if (fichas) manuales[clave] = fichas
            else delete manuales[clave]
            const vacio = Object.keys(manuales).length === 0
            tocar(
              p.id,
              { fichas_manual: vacio ? null : JSON.stringify(manuales) },
              { fichasManual: vacio ? null : manuales },
            )
          }
          const pinta = (clave: string, rotulo: string) => {
            const fila = reparto.rows.find((r) => r.id === idFila(p.id, clave))
            return fila ? (
              <FichasDelJugador
                fila={fila}
                colores={colores}
                puedeEditar={puedeEditar}
                guardar={guardarFichas(clave)}
                /* En tornecash todas las entregas valen lo mismo, así que lo que se
                   acomoda a mano se le copia a la mesa entera de una vez. */
                aplicar={{
                  cuantos: mismoValorQue(fila, reparto.rows).length,
                  hazlo: () =>
                    aplicarRepartoATodos(fila, reparto.rows, datos.participaciones, tocar),
                }}
                rotulo={rotulo}
                formato={puntos}
              />
            ) : null
          }

          return (
            <section key={p.id} className="panel">
              <b className="mb-3 block truncate font-display text-lg font-semibold text-ink">
                {p.nombre}
              </b>

              <div className="mb-3">{pinta('entrada', 'Fichas de entrada')}</div>

              <div className="mb-1 flex items-center justify-between gap-2.5">
                <span className="text-sm font-semibold text-ink-soft">Recompras</span>
                <Stepper
                  label="recompra"
                  value={num(p.rebuys)}
                  onChange={(v) => puedeEditar && tocar(p.id, { rebuys: v }, { rebuys: v })}
                />
              </div>
              <p className="mt-0 mb-3 text-[11.5px] leading-snug text-ink-soft">
                Las que quiera, a {money(cuotaDeRecompra(torneo))} y {puntos(stack)} puntos cada
                una. <b className="text-ink">Sólo al quedarse en ceros.</b>
              </p>

              {/* Un renglón por recompra: es lo que se le entrega en el momento. */}
              {conceptos(p)
                .filter((c) => c.clave.startsWith('r'))
                .map((c) => (
                  <div
                    key={c.clave}
                    className="mb-3 rounded-xl border border-paper-line bg-paper-soft px-3 py-1"
                  >
                    {pinta(c.clave, c.rotulo)}
                  </div>
                ))}

              <p className="m-0 text-right text-xs text-ink-soft">
                Puso: <b className="text-ink">{money(laDe(p).puso)}</b> ·{' '}
                {puntos(laDe(p).dadas)} puntos
              </p>
            </section>
          )
        })}

        <InventarioUsado reparto={reparto} colores={colores} />

        {puedeEditar && <Ajustes torneo={torneo} cambiar={cambiarTorneo} />}
      </>
    )
  }

  /* ------------------------------------------------ cash out: contar y cerrar */
  if (pestana === 'final') {
    /*
     * Al que ya acabó se le cierra y su tarjeta se va abajo, a la lista corta y en
     * orden. Así arriba queda siempre lo que falta por hacer, y la mesa se va
     * ordenando sola conforme la gente se levanta.
     */
    const estaContado = (p: Participacion) => p.contadas_por !== null || laDe(p).finales > 0
    const porContar = (p: Participacion): PorContar => ({
      id: p.id,
      nombre: p.nombre,
      fichas: leerJson<Chips>(p.fichas_final, {}),
      contado: estaContado(p),
    })
    const { usage } = repartoDeTornecash(datos.participaciones, colores, torneo)
    const salieron = Object.fromEntries(colores.map((c) => [c.key, usage[c.key]?.used ?? 0]))
    const abiertos = datos.participaciones.filter((p) => !p.cerrado_en)
    const cerrados = [...datos.participaciones.filter((p) => p.cerrado_en)].sort(
      (a, b) => laDe(b).neta - laDe(a).neta,
    )

    return (
      <>
        <Resumen
          bolsa={bolsa}
          entradas={entradas}
          recompras={recompras}
          cerrados={cerrados.length}
        />

        <section className="panel">
          <p className="panel-title">
            <span>Contar las fichas</span>
          </p>
          <p className="mt-0 mb-0 text-[12.5px] leading-snug text-ink-soft">
            De aquí sale el lugar. Lo que cuenta no son las fichas que tiene enfrente, sino{' '}
            <b className="text-ink">lo que le ganó a la noche</b>: esos puntos menos todos los
            que compró. Al que ya acabó se le cierra y se va a la lista de abajo.
          </p>
        </section>

        {/* Uno por jugador: sus puntos, sus recompras y el botón de cerrarlo. Todo en la
            misma tarjeta, que es lo que se tiene enfrente cuando alguien se levanta. */}
        {abiertos.map((p) => {
          const x = laDe(p)
          const yaContado = estaContado(p)
          return (
            <section key={p.id} className="panel">
              <div className="mb-2 flex items-center gap-2">
                <b className="min-w-0 flex-1 truncate font-display text-lg font-semibold text-ink">
                  {p.nombre}
                </b>
                {yaContado && (
                  <span className="flex shrink-0 items-center gap-1 rounded-full bg-win/12 px-2 py-0.5 text-[11px] font-bold text-win-tinta">
                    <Check size={11} strokeWidth={3} />
                    Contado
                  </span>
                )}
              </div>

              <FichasContadas
                jugador={porContar(p)}
                colores={colores}
                deshabilitado={!puedeContar}
                onContar={() => setContando(p.id)}
              />

              {/* La resta de la noche, en puntos y nada más. */}
              <div className="mt-3 grid grid-cols-3 gap-2">
                <Celda rotulo="Compró" valor={puntos(x.dadas)} />
                <Celda rotulo="Hizo" valor={puntos(x.finales)} fuerte />
                <Celda rotulo="Le ganó" valor={conSigno(x.neta)} tono={tonoPuntos(x.neta)} />
              </div>

              {num(p.rebuys) > 0 && (
                <p className="mt-2 mb-0 text-[11.5px] leading-snug text-ink-soft">
                  Lleva {num(p.rebuys)} {num(p.rebuys) === 1 ? 'recompra' : 'recompras'} y{' '}
                  {money(x.puso)} puestos. Se agregan en el registro.
                </p>
              )}

              {puedeEditar && (
                <button
                  type="button"
                  className={`btn ${yaContado ? 'btn-marca' : 'btn-ghost'} mt-3`}
                  onClick={() =>
                    tocar(p.id, { cerrado_en: new Date().toISOString() }, { cerrado: true })
                  }
                >
                  <Check size={16} strokeWidth={2.6} />
                  Cerrar a {p.nombre.split(' ')[0]}
                </button>
              )}
            </section>
          )
        })}

        <ContarFichas
          jugadores={abiertos.map(porContar)}
          contando={contando}
          colores={colores}
          formato={puntos}
          salieron={salieron}
          otros={cerrados.map((p) => leerJson<Chips>(p.fichas_final, {}))}
          onCambiar={setContando}
          onGuardado={recargar}
        />

        {cerrados.length > 0 && (
          <section className="panel">
            <p className="panel-title">
              <span>Ya cerrados</span>
            </p>
            <ul className="m-0 list-none p-0">
              {cerrados.map((p, i) => {
                const x = laDe(p)
                return (
                  <li
                    key={p.id}
                    className="flex items-center gap-2 border-b border-dashed border-paper-line py-2 last:border-b-0"
                  >
                    <b className="w-5 shrink-0 text-center font-display text-sm text-ink-soft">
                      {i + 1}
                    </b>
                    <span className="min-w-0 flex-1">
                      <b className="block truncate text-[13.5px] text-ink">{p.nombre}</b>
                      <span className="block text-[11px] leading-tight text-ink-soft">
                        hizo {puntos(x.finales)} · compró {puntos(x.dadas)}
                        {num(p.rebuys) > 0 && ` · ${num(p.rebuys)} de recompra`}
                      </span>
                    </span>
                    <b className={`shrink-0 font-display text-lg tabular-nums ${tonoPuntos(x.neta)}`}>
                      {conSigno(x.neta)}
                    </b>
                    {puedeEditar && (
                      <button
                        type="button"
                        aria-label={`Reabrir a ${p.nombre}`}
                        onClick={() => tocar(p.id, { cerrado_en: null }, { cerrado: false })}
                        className="ml-1 shrink-0 cursor-pointer rounded-lg border-none bg-ink/8 px-2 py-1.5 active:scale-95"
                      >
                        <RotateCcw size={13} strokeWidth={2.6} className="text-ink-soft" />
                      </button>
                    )}
                  </li>
                )
              })}
            </ul>
          </section>
        )}

        {puedeEditar && <Ajustes torneo={torneo} cambiar={cambiarTorneo} />}
      </>
    )
  }

  /* ------------------------------------------------ cómo quedó la noche */
  const paraCompartir: DatosTornecash = {
    tipo: 'tornecash',
    titulo: datos.liga.nombre,
    subtitulo: datos.partida.nombre || datos.partida.fecha,
    bolsa,
    cuota: num(torneo.buyIn),
    entradas,
    recompras,
    dineroEntradas: entradas * num(torneo.buyIn),
    dineroRecompras: recompras * cuotaDeRecompra(torneo),
    filas: tabla.map((x) => ({
      lugar: x.lugar,
      nombre: nombreDe(x.jugador.id),
      hizo: x.finales,
      compro: x.dadas,
      neto: x.neta,
      premio: x.saco,
      pct: bolsa > 0 ? Math.round((x.saco / bolsa) * 100) : 0,
    })),
  }

  const comoTexto = () =>
    [
      `${datos.liga.nombre} · Tornecash · ${datos.partida.nombre || datos.partida.fecha}`,
      ...tabla.map(
        (x) =>
          `${x.lugar}º ${nombreDe(x.jugador.id)} — ${conSigno(x.neta)} pts` +
          (x.saco > 0 ? ` · cobra ${money(x.saco)}` : ''),
      ),
      `Bolsa ${money(bolsa)}: ${entradas} entradas y ${recompras} recompras de ${money(num(torneo.buyIn))}.`,
    ].join('\n')

  return (
    <>
      {avisos.length > 0 && (
        <section className="panel ring-1 ring-marca/30">
          <p className="panel-title">
            <span>Antes de cerrar</span>
          </p>
          <ul className="m-0 list-none p-0">
            {avisos.map((a, i) => (
              <li key={i} className="flex items-start gap-2 py-1">
                <AlertTriangle size={14} strokeWidth={2.6} className="mt-0.5 shrink-0 text-marca" />
                <span className="text-[12.5px] leading-snug text-ink">{a}</span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* La tabla, en puntos y nada más: los que hizo, los que compró y la resta. */}
      <section className="panel">
        <p className="panel-title">
          <span>Cómo quedaron</span>
        </p>
        <p className="mt-0 mb-3 text-[12px] leading-snug text-ink-soft">
          En puntos. El lugar lo da{' '}
          <b className="text-ink">lo que le ganó cada quien a la noche</b>: los puntos que hizo
          menos los que compró al entrar y al recomprar.
        </p>

        <table className="w-full border-collapse text-[13px]">
          <thead>
            <tr className="text-[10px] tracking-[.5px] text-ink-soft uppercase">
              <th className="px-1 pb-2 text-left font-semibold">Jugador</th>
              <th className="px-1 pb-2 text-right font-semibold">Hizo</th>
              <th className="px-1 pb-2 text-right font-semibold">Compró</th>
              <th className="px-1 pb-2 text-right font-semibold">Le ganó</th>
            </tr>
          </thead>
          <tbody>
            {tabla.map((x) => (
              <tr key={x.jugador.id} className="border-t border-dashed border-paper-line">
                <td className="max-w-[130px] px-1 py-2">
                  <span className="flex items-center gap-1.5">
                    {x.lugar <= 3 && <Medalla lugar={x.lugar} size={14} />}
                    <span className="truncate font-semibold text-ink">
                      {nombreDe(x.jugador.id)}
                    </span>
                  </span>
                  <span className="block text-[10.5px] leading-tight text-ink-soft">
                    {x.lugar}º
                    {num(x.jugador.rebuys) > 0 && ` · ${num(x.jugador.rebuys)} de recompra`}
                  </span>
                </td>
                <td className="px-1 py-2 text-right font-display whitespace-nowrap text-ink tabular-nums">
                  {puntos(x.finales)}
                </td>
                <td className="px-1 py-2 text-right font-display whitespace-nowrap text-ink-soft tabular-nums">
                  {puntos(x.dadas)}
                </td>
                <td
                  className={`px-1 py-2 text-right font-display whitespace-nowrap tabular-nums ${tonoPuntos(x.neta)}`}
                >
                  {conSigno(x.neta)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {/* Y aparte, el dinero: de dónde salió la bolsa y cómo se parte. */}
      <section className="panel">
        <p className="panel-title">
          <span>El dinero de la noche</span>
        </p>

        <div className="mb-3 rounded-xl bg-noche-linea px-3.5 py-3 text-paper">
          <span className="block text-[10.5px] font-bold tracking-[.6px] uppercase opacity-70">
            Bolsa a repartir
          </span>
          <b className="block font-display text-[30px] leading-tight">{money(bolsa)}</b>
          <span className="mt-1 block text-[12px] leading-snug opacity-80">
            {entradas} {entradas === 1 ? 'entrada' : 'entradas'},{' '}
            {money(entradas * num(torneo.buyIn))} · {recompras}{' '}
            {recompras === 1 ? 'recompra' : 'recompras'},{' '}
            {money(recompras * cuotaDeRecompra(torneo))}
          </span>
        </div>

        <ul className="m-0 list-none p-0">
          {(torneo.payouts ?? []).map((po, i) => {
            const quien = tabla.find((x) => x.lugar === i + 1)
            return (
              <li
                key={i}
                className="flex items-center gap-2 border-b border-dashed border-paper-line py-2 last:border-b-0"
              >
                <Medalla lugar={i + 1} size={15} />
                <span className="min-w-0 flex-1">
                  <b className="block truncate text-[13.5px] text-ink">
                    {quien ? nombreDe(quien.jugador.id) : '—'}
                  </b>
                  <span className="block text-[11px] leading-tight text-ink-soft">
                    {i + 1}º lugar · {num(po.pct)}% de la bolsa
                  </span>
                </span>
                <b className="shrink-0 font-display text-lg text-ink tabular-nums">
                  {money((bolsa * num(po.pct)) / 100)}
                </b>
              </li>
            )
          })}
        </ul>
      </section>

      <ShareBlock
        datos={paraCompartir}
        texto={comoTexto}
        alt={`Cómo quedó la noche de tornecash en ${datos.liga.nombre}`}
      />

      {/* A quién ya se le pagó. Sólo los que cobran: al que no alcanzó lugar no hay nada
          que entregarle y ponerlo aquí nada más estorba. */}
      <RepartoDinero
        filas={tabla
          .filter((x) => x.saco > 0)
          .map((x) => ({ p: x.jugador, nombre: nombreDe(x.jugador.id), leToca: x.saco }))}
        totalMesa={bolsa}
        redondeo={datos.partida.redondeo ?? 50}
        puedeEditar={puedeEditar}
        titulo={datos.liga.nombre}
        subtitulo={datos.partida.nombre || datos.partida.fecha}
        onRedondeo={onRedondeo}
        onPago={(id, pagado) => tocar(id, { pagado }, { pagado })}
      />

      {/* Las fichas que salieron contra las que volvieron. Es el mismo candado que en
          cash: si no cuadran, el conteo está mal y todo lo de arriba sale mal. */}
      <Inventario
        cuadre={calcularCuadre(
          datos.participaciones,
          colores,
          repartoDeTornecash(datos.participaciones, colores, torneo),
          (q) => puestoPor(q, torneo),
          (q) => (tabla.find((x) => x.jugador.id === q.id)?.saco ?? 0) > 0,
        )}
      />

      {puedeEditar && <Ajustes torneo={torneo} cambiar={cambiarTorneo} />}
    </>
  )
}

/*
 * Cómo va la noche, en tres cifras.
 *
 * Va en las dos pestañas de trabajo porque es lo que se consulta a cada rato: cuánto
 * se ha juntado, cuánta gente entró y cuántas recompras llevan.
 */
function Resumen({
  bolsa,
  entradas,
  recompras,
  cerrados,
}: {
  bolsa: number
  entradas: number
  recompras: number
  cerrados: number
}) {
  return (
    <section className="panel">
      <p className="panel-title">
        <span>Cómo va</span>
      </p>
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-noche-linea px-3 py-2.5 text-paper">
          <span className="block text-[10px] tracking-[.6px] uppercase opacity-70">Bolsa</span>
          <b className="font-display text-2xl">{money(bolsa)}</b>
        </div>
        <div className="rounded-xl border border-paper-line bg-white px-3 py-2.5">
          <span className="block text-[10px] tracking-[.6px] text-ink-soft uppercase">
            Entradas
          </span>
          <b className="font-display text-2xl text-ink">{entradas}</b>
        </div>
        <div className="rounded-xl border border-paper-line bg-white px-3 py-2.5">
          <span className="block text-[10px] tracking-[.6px] text-ink-soft uppercase">
            Recompras
          </span>
          <b className="font-display text-2xl text-ink">{recompras}</b>
        </div>
      </div>
      {cerrados > 0 && (
        <p className="mt-2.5 mb-0 text-[12px] leading-snug text-ink-soft">
          Ya cerraron <b className="text-ink">{cerrados}</b> de {entradas}; quedan abajo, en
          orden.
        </p>
      )}
    </section>
  )
}

/** Una de las tres cajitas de la resta. */
function Celda({
  rotulo,
  valor,
  tono = 'text-ink',
  fuerte = false,
}: {
  rotulo: string
  valor: string
  tono?: string
  fuerte?: boolean
}) {
  return (
    <div
      className={`rounded-xl px-2.5 py-2 ${fuerte ? 'bg-ink/6' : 'border border-paper-line bg-white'}`}
    >
      <span className="block text-[10px] tracking-[.5px] text-ink-soft uppercase">{rotulo}</span>
      <b className={`font-display text-lg tabular-nums ${tono}`}>{valor}</b>
    </div>
  )
}

/*
 * Lo que se acordó esa noche: cuánto cuesta entrar, cuántos puntos da y cómo se parte la
 * bolsa.
 *
 * Lo que vale cada ficha no se pregunta aquí: sale del inventario de la liga, igual que
 * siempre. La ficha es la misma y no tiene por qué valer una cosa el viernes y otra el
 * sábado.
 */
function Ajustes({
  torneo,
  cambiar,
}: {
  torneo: ConfigTorneo
  cambiar: (t: ConfigTorneo) => void
}) {
  return (
    <section className="panel">
      <p className="panel-title">
        <span>Lo que se acordó</span>
      </p>

      <div className="mb-2 grid grid-cols-2 gap-2">
        <label className="block">
          <span className="field-label">Cuota de entrada</span>
          <span className="field-box mt-1 block">
            <NumInput
              value={num(torneo.buyIn)}
              mode="decimal"
              aria-label="Cuota de entrada"
              onChange={(v) =>
                cambiar({ ...torneo, buyIn: Math.max(0, v), rebuyPrice: Math.max(0, v) })
              }
            />
          </span>
        </label>
        <label className="block">
          <span className="field-label">Puntos por entrada</span>
          <span className="field-box mt-1 block">
            <NumInput
              value={num(torneo.stack)}
              mode="decimal"
              aria-label="Puntos por entrada"
              onChange={(v) => cambiar({ ...torneo, stack: Math.max(0, v) })}
            />
          </span>
        </label>
      </div>
      <p className="mt-0 mb-4 text-[11.5px] leading-snug text-ink-soft">
        La recompra cuesta lo mismo y da los mismos puntos. Lo que vale cada ficha sale del
        inventario de la liga.
      </p>

      <p className="field-label mt-0 mb-1.5">Cómo se parte la bolsa</p>
      <Premios
        payouts={torneo.payouts ?? []}
        onCambiar={(payouts) => cambiar({ ...torneo, payouts })}
      />
    </section>
  )
}
