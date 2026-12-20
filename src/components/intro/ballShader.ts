/**
 * Bola 3D: um único shader desenha todas as bolas a partir da normal da esfera.
 * Nada de textura: cada esporte é um padrão procedural (gomos, faixas, linhas, feltro).
 */

export const SKINS = ['futsal', 'volei', 'handebol', 'tenis', 'basquete', 'futebol'] as const
export type Skin = (typeof SKINS)[number]
export const skinIndex = (s: Skin) => SKINS.indexOf(s)

export const SKIN_LABEL: Record<Skin, string> = {
  futsal: 'Futsal',
  volei: 'Vôlei',
  handebol: 'Handebol',
  tenis: 'Tênis',
  basquete: 'Basquete',
  futebol: 'Futebol',
}

/** Cor média de cada bola, usada no fallback sem WebGL e no brilho do chão. */
export const SKIN_TINT: Record<Skin, string> = {
  futsal: '#F4EFE6',
  volei: '#F2C230',
  handebol: '#2F6BD8',
  tenis: '#D8E83A',
  basquete: '#E8742C',
  futebol: '#F4EFE6',
}

export const vertexShader = /* glsl */ `
varying vec3 vObjN;
varying vec3 vViewN;
varying vec3 vViewPos;
uniform float uSquash;
uniform vec2 uSqDir;
// 0 a 1: quanto o lado do toque (uSqDir) fica chapado contra a mão, o pé ou o chão
uniform float uDent;
void main() {
  vObjN = normalize(position);
  vViewN = normalize(normalMatrix * normal);
  // amassado: achata ao longo de uSqDir (na tela) e alarga na perpendicular
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vViewPos = mv.xyz;
  vec4 c = modelViewMatrix * vec4(0.0, 0.0, 0.0, 1.0);
  vec2 d = mv.xy - c.xy;
  float along = dot(d, uSqDir);
  vec2 perp = d - uSqDir * along;
  if (along > 0.0 && uDent > 0.0) {
    float a = along / length(modelViewMatrix[0].xyz);
    float flatK = pow(1.0 / (1.0 - uDent), 4.0) - 1.0;
    along /= pow(1.0 + flatK * a * a * a * a, 0.25);
  }
  perp *= 1.0 + uDent * 0.22;
  d = uSqDir * along * (1.0 - uSquash) + perp * (1.0 + uSquash * 0.55);
  gl_Position = projectionMatrix * vec4(c.xy + d, mv.z, 1.0);
}
`

export const fragmentShader = /* glsl */ `
precision highp float;
varying vec3 vObjN;
varying vec3 vViewN;
varying vec3 vViewPos;
uniform float uSkinA;
uniform float uSkinB;
uniform float uMix;
uniform float uFlash;
uniform vec3 uRim;
// 1 = bola desenhada (cores chapadas, contorno de tinta), 0 = bola realista
uniform float uToon;

const float PHI = 1.61803398875;
const float IPHI = 0.61803398875;

vec3 hex(float r, float g, float b) { return vec3(r, g, b) / 255.0; }

float hash(vec3 p) {
  p = fract(p * 0.3183099 + 0.1);
  p *= 17.0;
  return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
}
float noise(vec3 x) {
  vec3 i = floor(x);
  vec3 f = fract(x);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash(i + vec3(0, 0, 0)), hash(i + vec3(1, 0, 0)), f.x),
                 mix(hash(i + vec3(0, 1, 0)), hash(i + vec3(1, 1, 0)), f.x), f.y),
             mix(mix(hash(i + vec3(0, 0, 1)), hash(i + vec3(1, 0, 1)), f.x),
                 mix(hash(i + vec3(0, 1, 1)), hash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}

vec3 perm(vec3 v, int i) {
  if (i == 1) return v.yzx;
  if (i == 2) return v.zxy;
  return v;
}

// Gomos de bola de futebol: os 12 pentágonos ficam nos vértices de um icosaedro
// e os 20 hexágonos nos vértices de um dodecaedro. Cada ponto pertence ao centro mais próximo.
void consider(vec3 d, vec3 p, float bias, float kind, inout float best, inout float second, inout float bestKind) {
  float s = dot(normalize(d), p) + bias;
  if (s > best) { second = best; best = s; bestKind = kind; }
  else if (s > second) { second = s; }
}

// devolve (tipo do gomo, distância até a costura)
vec2 soccer(vec3 p) {
  float best = -9.0;
  float second = -9.0;
  float kind = 0.0;
  float pb = 0.018; // pentágono um pouco maior, como na bola de verdade
  for (int i = 0; i < 3; i++) {
    for (int sy = 0; sy < 2; sy++) {
      for (int sz = 0; sz < 2; sz++) {
        vec3 v = vec3(0.0, sy == 0 ? 1.0 : -1.0, sz == 0 ? PHI : -PHI);
        consider(perm(v, i), p, pb, 0.0, best, second, kind);
        vec3 w = vec3(0.0, sy == 0 ? PHI : -PHI, sz == 0 ? IPHI : -IPHI);
        consider(perm(w, i), p, 0.0, 2.0, best, second, kind);
      }
    }
  }
  for (int sx = 0; sx < 2; sx++) {
    for (int sy = 0; sy < 2; sy++) {
      for (int sz = 0; sz < 2; sz++) {
        vec3 c = vec3(sx == 0 ? 1.0 : -1.0, sy == 0 ? 1.0 : -1.0, sz == 0 ? 1.0 : -1.0);
        consider(c, p, 0.0, 1.0, best, second, kind);
      }
    }
  }
  return vec2(kind, best - second);
}

float seamLine(float d, float w) {
  // no desenho a costura é um traço de tinta mais grosso e de borda firme
  float ww = w * (1.0 + 0.6 * uToon);
  return 1.0 - smoothstep(ww * mix(0.45, 0.8, uToon), ww, d);
}

vec3 skinColor(float s, vec3 p) {
  vec3 ink = hex(27.0, 33.0, 48.0);
  vec3 paper = hex(246.0, 242.0, 234.0);
  vec3 orange = hex(240.0, 100.0, 44.0);

  if (s < 0.5) {
    // futsal: a clássica preta e branca, com costuras um pouco mais marcadas
    vec2 g = soccer(p);
    vec3 col = g.x < 0.5 ? hex(20.0, 21.0, 26.0) : paper;
    col = mix(col, hex(70.0, 72.0, 80.0), seamLine(g.y, 0.011));
    return col;
  }
  if (s > 4.5) {
    // futebol: clássica branca com pentágonos pretos
    vec2 g = soccer(p);
    vec3 col = g.x < 0.5 ? ink : paper;
    col = mix(col, hex(120.0, 118.0, 116.0), seamLine(g.y, 0.009));
    return col;
  }
  if (s < 1.5) {
    // vôlei: três faixas por face, em azul, amarelo e branco
    vec3 a = abs(p);
    vec3 q = p;
    float face = 0.0;
    float u = 0.0;
    float edge = 0.0;
    if (a.x >= a.y && a.x >= a.z) { u = q.y / a.x; face = 0.0; edge = a.x - max(a.y, a.z); }
    else if (a.y >= a.z) { u = q.z / a.y; face = 1.0; edge = a.y - max(a.x, a.z); }
    else { u = q.x / a.z; face = 2.0; edge = a.z - max(a.x, a.y); }
    float t = (u + 1.0) * 1.5;
    float band = floor(clamp(t, 0.0, 2.999));
    float k = mod(band + face, 3.0);
    vec3 col = k < 0.5 ? hex(31.0, 74.0, 168.0) : (k < 1.5 ? hex(242.0, 194.0, 48.0) : paper);
    float inner = abs(fract(t) - 0.5);
    float seam = max(seamLine(0.5 - inner, 0.06), seamLine(edge, 0.03));
    return mix(col, col * 0.55, seam);
  }
  if (s < 2.5) {
    // handebol: gomos de futebol com cores de quadra e faixas largas
    vec2 g = soccer(p);
    vec3 col = g.x < 0.5 ? hex(242.0, 194.0, 48.0) : (g.x < 1.5 ? hex(47.0, 107.0, 216.0) : paper);
    col = mix(col, ink, seamLine(g.y, 0.011));
    return col;
  }
  if (s < 3.5) {
    // tênis: feltro amarelo-limão com a costura branca em sela
    float fuzz = (noise(p * 90.0) * 0.12 + noise(p * 23.0) * 0.08) * (1.0 - uToon);
    vec3 col = hex(214.0, 232.0, 58.0) * (0.92 + fuzz);
    float g = p.z - 0.85 * (p.x * p.x - p.y * p.y);
    col = mix(col, paper, seamLine(abs(g), 0.07));
    return col;
  }
  // basquete: laranja granulado com as oito divisões em preto
  float grain = noise(p * 120.0);
  vec3 col = mix(hex(226.0, 110.0, 40.0) * (0.9 + grain * 0.16), hex(242.0, 104.0, 22.0), uToon);
  float l1 = abs(p.y);
  float l2 = abs(p.x);
  float l3 = abs(abs(p.z) - 0.72);
  float lw = mix(0.035, 0.022, uToon);
  float line = max(max(seamLine(l1, lw), seamLine(l2, lw)), seamLine(l3, lw));
  return mix(col, hex(24.0, 18.0, 16.0), line);
}

void main() {
  vec3 p = normalize(vObjN);
  vec3 col = mix(skinColor(uSkinA, p), skinColor(uSkinB, p), uMix);

  vec3 n = normalize(vViewN);
  vec3 L = normalize(vec3(-0.45, 0.65, 0.75));
  float diff = max(dot(n, L), 0.0);
  vec3 R = reflect(-L, n);
  float spec = pow(max(R.z, 0.0), 28.0);
  float rim = pow(1.0 - max(n.z, 0.0), 2.6);

  vec3 lit = col * (0.34 + 0.78 * diff);
  lit += spec * 0.32;
  lit += uRim * rim * 0.55;
  // desenho: três tons chapados (sombra, meio, luz), um brilho branco recortado
  // e o contorno de tinta na borda, como nos atletas
  // dois tons, como a pintura dos atletas
  float band = diff > 0.3 ? 1.04 : 0.78;
  vec3 toon = col * band;
  // sem brilho branco: a bolinha clara parecia uma mancha na bola girando
  // borda medida contra a direção da câmera (com perspectiva, n.z não chega a 0 na borda)
  float facing = max(dot(n, isOrthographic ? vec3(0.0, 0.0, 1.0) : normalize(-vViewPos)), 0.0);
  float ink = smoothstep(0.30, 0.24, facing);
  toon = mix(toon, hex(20.0, 18.0, 28.0), ink);
  lit = mix(lit, toon, uToon);
  lit = mix(lit, vec3(1.0), uFlash);
  gl_FragColor = vec4(lit, 1.0);
}
`
