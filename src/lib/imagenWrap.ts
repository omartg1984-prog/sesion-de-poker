import {
  CREAM,
  LOSS,
  MARCA,
  NOCHE_ALTO,
  NOCHE_HONDO,
  WIN,
  cargarImagenes,
  dibujarAvatar,
  lineaTenue,
  makeCanvas,
  roundRect,
} from './lienzo'
import { conSigno, type Resumen } from './wrap'

/** Achica la letra hasta que quepa, y si ni así, corta con puntos suspensivos. */
function escribir(
  ctx: CanvasRenderingContext2D,
  texto: string,
  x: number,
  y: number,
  ancho: number,
  px: number,
  familia: string,
) {
  let t = texto
  let s = px
  const fija = () => (ctx.font = `${familia.replace('PX', `${s}px`)}`)
  fija()
  while (s > px * 0.65 && ctx.measureText(t).width > ancho) {
    s -= 1
    fija()
  }
  while (t.length > 2 && ctx.measureText(t).width > ancho) t = t.slice(0, -2) + '…'
  ctx.fillText(t, x, y)
}

const KHAND = "700 PX 'Khand',Arial,sans-serif"
const INTER = "500 PX 'Inter',Arial,sans-serif"

/** El resumen de la temporada en vertical, del tamaño de un estado de WhatsApp. */
export async function dibujarWrap(d: {
  liga: string
  temporada: string
  resumen: Resumen
}): Promise<HTMLCanvasElement> {
  await document.fonts?.ready
  const W = 720
  const H = 1280
  const { cv, ctx } = makeCanvas(W, H)
  const caras = await cargarImagenes(d.resumen.podio.map((p) => p.foto))

  const g = ctx.createRadialGradient(W / 2, 0, 80, W / 2, 200, H)
  g.addColorStop(0, NOCHE_ALTO)
  g.addColorStop(1, NOCHE_HONDO)
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)

  ctx.textAlign = 'center'
  ctx.fillStyle = '#ffffff'
  escribir(ctx, d.liga.toUpperCase(), W / 2, 92, W - 100, 54, KHAND)
  ctx.fillStyle = CREAM
  escribir(ctx, d.temporada, W / 2, 130, W - 100, 24, INTER)

  /* La carta del campeón. */
  const [uno, ...otros] = d.resumen.podio
  ctx.fillStyle = '#df1f2e'
  roundRect(ctx, 48, 168, W - 96, 400, 28)
  ctx.fill()
  ctx.fillStyle = '#ffffff'
  ctx.textAlign = 'center'
  for (const vuelta of [false, true]) {
    ctx.save()
    if (vuelta) {
      ctx.translate(W, 168 * 2 + 400)
      ctx.rotate(Math.PI)
    }
    ctx.font = "700 46px 'Khand',Arial,sans-serif"
    ctx.fillText('A', 88, 222)
    ctx.font = '32px Arial,sans-serif'
    ctx.fillText('♥\uFE0E', 88, 254)
    ctx.restore()
  }
  if (uno) {
    dibujarAvatar(ctx, caras[0] ?? null, uno.nombre, W / 2, 288, 78, '#ffffff')
    ctx.textAlign = 'center'
    ctx.fillStyle = '#ffffff'
    escribir(ctx, uno.nombre, W / 2, 432, W - 240, 62, KHAND)
    escribir(ctx, 'Campeón de la temporada', W / 2, 468, W - 260, 24, INTER)
    escribir(
      ctx,
      `${uno.puntos} pts   ${conSigno(uno.balance)}`.replace('-', '−'),
      W / 2,
      524,
      W - 240,
      40,
      KHAND,
    )
  }

  let y = 626
  otros.forEach((p, i) => {
    ctx.textAlign = 'left'
    ctx.fillStyle = CREAM
    ctx.font = "700 32px 'Khand',Arial,sans-serif"
    ctx.fillText(`${i + 2}º`, 56, y + 10)
    dibujarAvatar(ctx, caras[i + 1] ?? null, p.nombre, 130, y, 26)
    ctx.textAlign = 'left'
    ctx.fillStyle = '#ffffff'
    escribir(ctx, p.nombre, 172, y + 11, 250, 34, KHAND)
    ctx.textAlign = 'right'
    ctx.fillText(`${p.puntos} pts`.replace('-', '−'), 536, y + 11)
    ctx.fillStyle = p.balance >= 0 ? WIN : LOSS
    ctx.font = "700 32px 'Khand',Arial,sans-serif"
    ctx.fillText(conSigno(p.balance), W - 56, y + 11)
    y += 68
  })

  lineaTenue(ctx, 56, W - 56, y - 18)
  y += 28
  const filas = d.resumen.renglones.slice(0, 8)
  const alto = Math.min(72, (H - 70 - y) / Math.max(1, filas.length))
  for (const r of filas) {
    ctx.textAlign = 'left'
    ctx.fillStyle = CREAM
    escribir(ctx, r.etiqueta, 56, y, 200, 23, INTER)
    ctx.fillStyle = '#ffffff'
    escribir(ctx, r.quien, 270, y, 240, 29, KHAND)
    ctx.textAlign = 'right'
    escribir(ctx, r.valor, W - 56, y, 140, 29, KHAND)
    y += alto
  }

  ctx.textAlign = 'center'
  ctx.fillStyle = MARCA
  ctx.font = "600 24px 'Khand',Arial,sans-serif"
  ctx.fillText('♠\uFE0E OnlyCards', W / 2, H - 34)
  return cv
}
