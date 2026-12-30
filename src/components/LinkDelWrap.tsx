import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import Logo from './Logo'
import { api, ErrorApi, type WrapPublico } from '../lib/api'
import { Wrap, mandarWrap, nombreDelWrap } from '../screens/liga/Wrap'

/*
 * El link que abre el wrap: `?wrap=<liga>&temporada=<id>`.
 *
 * Se ve sin cuenta: al que le llega por WhatsApp no se le puede pedir un PIN que ya no se
 * acuerda para enseñarle quién ganó. Sólo se abre esto; lo demás de la liga sigue
 * pidiendo entrar.
 *
 * El link se queda en la dirección mientras el resumen está abierto, para que recargar no
 * lo pierda, y se borra al cerrarlo.
 */

const GUARDADO = 'onlycards_wrap'

interface Pedido {
  liga: string
  temporada: string
}

function leer(): Pedido | null {
  const params = new URLSearchParams(window.location.search)
  const liga = params.get('wrap')
  if (liga) return { liga, temporada: params.get('temporada') || 'todo' }
  /* La versión anterior de la app borraba la dirección y lo dejaba guardado aquí: si el
     teléfono se actualiza a media apertura, se recoge de este lado. */
  try {
    const crudo = sessionStorage.getItem(GUARDADO)
    return crudo ? (JSON.parse(crudo) as Pedido) : null
  } catch {
    return null
  }
}

function olvidar() {
  try {
    sessionStorage.removeItem(GUARDADO)
  } catch {
    /* da igual */
  }
  const params = new URLSearchParams(window.location.search)
  params.delete('wrap')
  params.delete('temporada')
  const limpia = window.location.pathname + (params.toString() ? `?${params}` : '')
  window.history.replaceState(null, '', limpia)
}

export default function LinkDelWrap() {
  const [pedido, setPedido] = useState(leer)
  const [wrap, setWrap] = useState<WrapPublico | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [intento, setIntento] = useState(0)

  useEffect(() => {
    if (!pedido) return
    let cancelado = false
    setError(null)
    api
      .wrap(pedido.liga, pedido.temporada)
      .then((r) => !cancelado && setWrap(r))
      .catch(
        (e) => !cancelado && setError(e instanceof ErrorApi ? e.message : 'No se pudo abrir el resumen'),
      )
    return () => {
      cancelado = true
    }
  }, [pedido, intento])

  if (!pedido) return null

  const cerrar = () => {
    olvidar()
    setPedido(null)
  }

  if (wrap) {
    const { liga, temporada, datos } = wrap
    return (
      <Wrap
        datos={datos}
        liga={liga}
        {...nombreDelWrap(temporada)}
        onInvitar={() => void mandarWrap(liga, temporada)}
        onCerrar={cerrar}
      />
    )
  }

  /* Tapa la pantalla de entrar: si se asomara, parecería que hay que entrar. */
  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-4 bg-noche-honda px-8 text-center text-white">
      <Logo size={72} conFondo />
      {error ? (
        <>
          <p role="alert" className="m-0 text-[16px] font-semibold">
            {error}
          </p>
          <div className="flex w-full max-w-[280px] flex-col gap-2">
            <button type="button" className="btn btn-marca" onClick={() => setIntento((n) => n + 1)}>
              Intentar otra vez
            </button>
            <button type="button" className="btn btn-ghost" onClick={cerrar}>
              Ir a OnlyCards
            </button>
          </div>
        </>
      ) : (
        <Loader2 size={22} className="animate-spin text-marca-alta" aria-label="Abriendo el resumen" />
      )}
    </div>
  )
}
