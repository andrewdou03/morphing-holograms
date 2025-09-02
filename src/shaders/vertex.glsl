uniform float uTime;
uniform float uProgress;
uniform vec2  uResolution;
uniform float uSize;
uniform float uStripeSpeed;
uniform float uStripeFreq;
uniform float uGlitch;


uniform vec3 uColorA;
uniform vec3 uColorB;

attribute vec3 aPositionTarget;
attribute float aSize;

varying vec3  vColor;
varying float vStripe;
varying float vFresnel;

#include ./includes/simplexNoise3d.glsl
#include ./includes/random2D.glsl

void main()
{
    // --- noise-based stagger for ripple-y morph ---
    float n0 = simplexNoise3d(position * 0.2);
    float n1 = simplexNoise3d(aPositionTarget * 0.2);
    float noise = mix(n0, n1, uProgress);
    noise = smoothstep(-1.0, 1.0, noise);

    float duration = 0.4;
    float delay = (1.0 - duration) * noise;
    float end = delay + duration;
    float progress = smoothstep(delay, end, uProgress);

    // --- morph positions ---
    vec3 pos = mix(position, aPositionTarget, progress);

    // --- subtle hologram glitch in model/world space ---
    vec4 modelPos = modelMatrix * vec4(pos, 1.0);
    float g = uGlitch; // strength uniform
    if (g > 0.0) {
        modelPos.x += (random2D(modelPos.xz + uTime) - 0.5) * g;
        modelPos.z += (random2D(modelPos.zx + uTime * 1.13) - 0.5) * g;
    }

    // --- view/projection ---
    vec4 mv = viewMatrix * modelPos;
    gl_Position = projectionMatrix * mv;

    // point size (pixel units). Clamp Z attenuation more aggressively
	float pixelSize = aSize * uSize * uResolution.y;
	float zAtten = 1.0 / max(2.0, -mv.z);   // was max(1.0, -mv.z)
	gl_PointSize = clamp(pixelSize * zAtten, 2.0, 12.0);

	// stripes: bump freq & speed a bit (tweakable via uniforms if you expose them)
	float stripes = fract((modelPos.y - uTime * uStripeSpeed) * uStripeFreq);
	stripes = pow(stripes, 3.0);
	vStripe = stripes;


    // --- "fresnel" proxy for points: use view direction z ---
    vec3 V = normalize(-mv.xyz);
    float fres = pow(1.0 - abs(V.z), 2.0);
    vFresnel = fres;

    // --- color mix based on noise field ---
    vColor = mix(uColorA, uColorB, noise);
}
