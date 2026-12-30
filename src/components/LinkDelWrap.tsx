import { useEffect, useState } from 'react'
import { api } from '../lib/api'
import { conAviso, useApp } from '../store/app'

/*
 * El link que abre el wrap: `?wrap=<liga>&temporada=<id>`.
 *
 * A propósito no lleva el código de la liga. Con el código cualquiera que reciba el
 * mensaje podría meterse, y aquí se está invitando a mirar, no a jugar: el que ya es de
 * la liga lo abre directo y el que no, no ve el dinero de nadie.
 *
 * Igual que la invitación, espera en la pestaña a que haya sesión.
 */

const GUARDADO = 'onlycards_wrap'

interface Pendiente {
  liga: string
  temporada: string
}

export const linkDelWrap = (ligaId: string, temporada: string | null) =>
  `${window.location.origin}/?wrap=${encodeURIComponent(ligaId)}&temporada=${encodeURIComponent(temporada ?? 'todo')}`

function leer(): Pendiente | null {
  const params = new URLSearchParams(window.location.search)
  const liga = params.get('wrap')
  if (liga) {
    const p = { liga, temporada: params.get('temporada') || 'todo' }
    params.delete('wrap')
    params.delete('temporada')
    const limpia = window.location.pathname + (params.toString() ? `?${params}` : '')
    window.history.replaceState(null, '', limpia)
    try {
      sessionStorage.setItem(GUARDADO, JSON.stringify(p))
    } catch {
      /* en una pestaña privada no se puede guardar; vale para este rato */
    }
    return p
  }
  try {
    const crudo = sessionStorage.getItem(GUARDADO)
    return crudo ? (JSON.parse(crudo) as Pendiente) : null
  } catch {
    return null
  }
}

export default function LinkDelWrap() {
  const usuario = useApp((s) => s.usuario)
  const irAlWrap = useApp((s) => s.irAlWrap)
  const [pendiente, setPendiente] = useState<Pendiente | null>(null)

  useEffect(() => setPendiente(leer()), [])

  useEffect(() => {
    if (!pendiente || !usuario) return
    let cancelado = false
    void (async () => {
      /* Se pregunta antes de ir: a quien no es de la liga el servidor le dice por qué no,
         en vez de dejarlo en una pantalla que nunca carga. */
      const r = await conAviso(() => api.liga(pendiente.liga))
      if (cancelado) return
      try {
        sessionStorage.removeItem(GUARDADO)
      } catch {
        /* da igual: de todos modos se limpia el estado */
      }
      setPendiente(null)
      if (r) irAlWrap(pendiente.liga, pendiente.temporada)
    })()
    return () => {
      cancelado = true
    }
  }, [pendiente, usuario, irAlWrap])

  return null
}
