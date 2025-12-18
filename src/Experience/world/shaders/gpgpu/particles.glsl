uniform float uTime;
uniform float uDelta;
uniform sampler2D uBase;
uniform float uInfluence;
uniform float uStrength;
uniform float uFrequency;

#include ../includes/simplexNoise4d.glsl

void main() {
    // gl_FragCoord - координаты в пикселях. Что бы перевести их в диапазон 0 - 1
    // просто делим на разрешение
    float time = uTime * 0.2;
    vec2 uv = gl_FragCoord.xy / resolution.xy;
    vec4 particle = texture(uParticles, uv);
    vec4 base = texture(uBase, uv);

    // Dead
    if (particle.a >= 1.0) {
        particle.a = mod(particle.a, 1.0);
        particle.xyz = base.xyz;

    }
    // Alive
    else {
        // Strength
        float strength = simplexNoise4d(vec4(base.xyz * 0.2, time + 1.0));
        float uInfluence = (uInfluence - 0.5) * (-2.0);
        strength = smoothstep(uInfluence, 1.0, strength);

        //Flow field
        vec3 flowField = vec3(
        simplexNoise4d(vec4(particle.xyz * uFrequency, time)),
        simplexNoise4d(vec4(particle.xyz * uFrequency + 1.0, time)),
        simplexNoise4d(vec4(particle.xyz * uFrequency + 2.0, time))
        );
        flowField = normalize(flowField);
        particle.xyz += flowField * strength * uDelta * uStrength;

        //Decay
        particle.a += uDelta * 0.3;
    }

    gl_FragColor = particle;
}
