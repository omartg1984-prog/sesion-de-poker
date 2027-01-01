import { num } from './money'
import type { ChipColor } from '../store/types'

/**
 * Las fichas de la que más vale a la que menos.
 *
 * `valores` manda cuando esa noche no valen lo que dice la liga. Las que valen lo mismo
 * se quedan en el orden en que estaban, y la lista original no se toca.
 */
export const deMayorAMenor = (
  colores: ChipColor[],
  valores?: Record<string, number>,
): ChipColor[] => {
  const vale = (c: ChipColor) => num(valores?.[c.key] ?? c.value)
  return [...colores].sort((a, b) => vale(b) - vale(a))
}
