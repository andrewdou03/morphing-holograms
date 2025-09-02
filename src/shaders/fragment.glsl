varying vec3  vColor;
varying float vStripe;
varying float vFresnel;

uniform float uFresnelBoost;
uniform float uAlphaGain;   // overall intensity gain
uniform float uAlphaMin;    // tiny floor if you need it (try 0.0–0.03)
uniform float uEdgeSoftness; // small, e.g. 0.01–0.03

void main() {
  vec2 uv = gl_PointCoord;
  float d = length(uv - 0.5);
  if (d > 0.5) discard;

  // thin, controllable edge (set uEdgeSoftness ~ 0.015)
  float r = 0.5;
  float edge = clamp(uEdgeSoftness, 0.0, 0.49);
  float edgeMask = 1.0 - smoothstep(r - edge, r, d);  // 1 at center -> 0 at rim

  // stripes also affect color so they’re visible at low intensity
  float stripeMix = 0.55 + 0.45 * vStripe;  // 0.55..1.0
  vec3  baseColor = vColor * stripeMix;

  // hologram brightness term
  float holo = vStripe * vFresnel + vFresnel * uFresnelBoost;

  // final scalar intensity BEFORE additive: sharpen by multiplying masks
  float intensity = edgeMask * holo * uAlphaGain;
  intensity = max(intensity, uAlphaMin);
  intensity = clamp(intensity, 0.0, 0.9);   // keep headroom to avoid “white out”

  // *** PREMULTIPLY: color already contains “alpha/intensity” ***
  vec3 outColor = baseColor * intensity;

  gl_FragColor = vec4(outColor, intensity);

  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
