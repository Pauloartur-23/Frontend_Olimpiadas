/* quadril, bola (u, v em frações da célula, 0,0 = canto de baixo à esquerda) e lado do toque (d, em graus) de cada quadro */
import type { Pose } from './actor'

export const SPIKER_W = 2.016
export const SPIKER: Pose[] = [
  { hip: 0.497 },
  { hip: 0.499 },
  { hip: 0.478 },
  { hip: 0.471 },
  { hip: 0.447 },
  { hip: 0.321 },
  { hip: 0.431 },
  { hip: 0.369 },
  { hip: 0.366, u: 0.322, v: 0.562 },
  { hip: 0.403, u: 0.358, v: 0.646 },
  { hip: 0.422, u: 0.575, v: 0.897, d: 242 },
  { hip: 0.424, u: 0.584, v: 0.915, d: 247 },
  { hip: 0.432, u: 0.567, v: 0.919, d: 240 },
  { hip: 0.425, u: 0.605, v: 0.899, d: 244 },
  { hip: 0.455 },
  { hip: 0.383 },
]
