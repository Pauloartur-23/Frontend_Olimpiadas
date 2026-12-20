import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, ShaderMaterial, type Texture } from 'three'
import type { ComicStage } from './ComicStage'

/**
 * Ginásio em caixa a partir da própria ilustração em perspectiva: descobrindo de onde ela foi
 * "fotografada", o mesmo desenho é projetado num piso, numa parede de fundo e em duas laterais de
 * verdade. De frente é idêntico à imagem; com a câmera girando, quadra, rede e paredes têm fundura.
 */
export interface BoxView {
  /** linha do horizonte (fração da imagem, de cima) */
  horizon: number
  /** distância focal (em larguras da imagem) e altura do ponto de vista (m) */
  focal: number
  eye: number
  /** distância do ponto de vista até a rede (que fica em z = 0) */
  net: number
  /** canto do fundo e ponto em que a lateral sai da imagem: [meia largura, distância] */
  corner: [number, number]
  edge: [number, number]
  /** torcida: no fundo e na borda da imagem, [topo, base] */
  crowdBack: [number, number]
  crowdEdge: [number, number]
}

/** altura das paredes: passa da tela em pé do celular (acima da imagem é só escuro) */
const TALL = 45

export function boxArena(stage: ComicStage, bg: Texture, ox: number, o: BoxView) {
  const img = bg.image as { width: number; height: number }
  const aspect = img.width / img.height
  const pos: number[] = []
  const src: number[] = []
  const floor: number[] = []
  type P = [number, number, number]
  const quad = (a: [P, P], b: [P, P], isFloor = 0) => {
    // a, b = os dois lados (de baixo e de cima), cada um com [posição, de onde copiar o desenho]
    for (const [p, s] of [a[0], b[0], b[1], a[0], b[1], a[1]].map((v) => v as unknown as [P, P])) {
      pos.push(ox + p[0], p[1], o.net - p[2])
      src.push(...s)
      floor.push(isFloor)
    }
  }
  const side = (p: [number, number], s: [number, number]) =>
    [
      [[p[0], 0, p[1]], [s[0], 0, s[1]]],
      [[p[0], TALL, p[1]], [s[0], TALL, s[1]]],
    ] as unknown as [P, P]
  const [cx, cd] = o.corner
  const [ex, ed] = o.edge
  quad(side([-cx, cd], [-cx, cd]), side([cx, cd], [cx, cd]))
  for (const k of [-1, 1]) {
    // a lateral da imagem e mais dois pedaços espelhados, na direção da câmera
    const at = (n: number): [number, number] => [k * (cx + (ex - cx) * n), cd + (ed - cd) * n]
    quad(side(at(0), at(0)), side(at(1), at(1)))
    quad(side(at(1), at(1)), side(at(2), at(0)))
    quad(side(at(2), at(0)), side(at(3), at(1)))
  }
  const X = 60
  const near = -20
  const fl = (x: number, d: number) => [[x, 0, d], [x, 0, d]]
  quad([fl(-X, cd), fl(-X, near)] as unknown as [P, P], [fl(X, cd), fl(X, near)] as unknown as [P, P], 1)

  const geo = new BufferGeometry()
  geo.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  geo.setAttribute('src', new BufferAttribute(new Float32Array(src), 3))
  geo.setAttribute('isFloor', new BufferAttribute(new Float32Array(floor), 1))
  const mat = new ShaderMaterial({
    depthWrite: false,
    side: DoubleSide,
    uniforms: {
      map: { value: bg },
      uTime: { value: 0 },
      // focal, focal × proporção, altura, horizonte
      uCam: { value: [o.focal, o.focal * aspect, o.eye, o.horizon] },
      uBack: { value: o.crowdBack },
      uEdge: { value: o.crowdEdge },
      uWall: { value: [cx, cd, ex, ed] },
      uCorner: { value: 0.5 - (o.focal * cx) / cd },
    },
    vertexShader: `
      attribute vec3 src; attribute float isFloor;
      varying vec3 vSrc; varying float vFloor;
      void main() { vSrc = src; vFloor = isFloor; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D map; uniform float uTime; uniform vec4 uCam; uniform vec2 uBack; uniform vec2 uEdge; uniform float uCorner; uniform vec4 uWall;
      varying vec3 vSrc; varying float vFloor;
      float fold(float v, float a, float b) { float w = b - a; return a + abs(mod(v - a + w, 2.0 * w) - w); }
      void main() {
        vec3 s = vSrc;
        if (vFloor > 0.5) {
          // piso fora da imagem: repete espelhado o pedaço mais perto que tem desenho
          s.x = clamp(s.x, -uWall.z * 0.96, uWall.z * 0.96);
          float dMin = uCam.y * uCam.z / (0.995 - uCam.w);
          if (s.z < dMin) s.z = fold(s.z, dMin, dMin * 1.12);
          float dSide = abs(s.x) * uCam.x / 0.495;
          // sem passar da parede naquele x
          float dWall = mix(uWall.y, uWall.w, clamp((abs(s.x) - uWall.x) / (uWall.z - uWall.x), 0.0, 1.0)) - 0.5;
          if (s.z < dSide) s.z = fold(s.z, dSide, max(dSide + 0.3, dWall));
        }
        vec2 p = vec2(0.5 + uCam.x * s.x / s.z, uCam.w - uCam.y * (s.y - uCam.z) / s.z);
        // acima da imagem o teto some no escuro
        float dark = smoothstep(-0.07, 0.0, p.y);
        p.y = abs(p.y);
        // a torcida balança em 10 quadros por segundo; grade, parede e piso ficam parados
        float e = min(p.x, 1.0 - p.x);
        vec2 m = mix(uEdge, uBack, clamp(e / uCorner, 0.0, 1.0));
        float band = (1.0 - vFloor) * smoothstep(m.x, m.x + 0.03, p.y) * (1.0 - smoothstep(m.y - 0.02, m.y, p.y));
        p.y += band * 0.0032 * sin(uTime * 9.0 + sin(p.x * 95.0) * 2.4 + sin(p.y * 70.0) * 2.0);
        p.x += band * 0.0012 * sin(uTime * 5.0 + p.x * 130.0 + p.y * 90.0);
        gl_FragColor = texture2D(map, vec2(p.x, 1.0 - min(p.y, 1.0)));
        gl_FragColor.rgb = mix(vec3(0.006, 0.008, 0.007), gl_FragColor.rgb, dark);
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new Mesh(geo, mat)
  mesh.frustumCulled = false
  mesh.renderOrder = 0
  mesh.onBeforeRender = () => void (mat.uniforms.uTime.value = Math.floor(performance.now() / 100) / 10)
  stage.scene.add(mesh)
  stage.renderer.initTexture(bg)
}
