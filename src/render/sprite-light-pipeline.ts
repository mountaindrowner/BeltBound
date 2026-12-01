import Phaser from 'phaser';
import { MAX_LOCAL_LIGHTS, type LocalLight } from './sprite-light.ts';

/**
 * The sprite-light shader (M6-ART-LIGHT-01). Atlas sprites drawn with it take the sector's star and local lights as
 * whole steps along their own palette ramp: the light data texture (laid out like the atlas, tools/art/lib/sprite-light.ts)
 * holds each pixel's surface tilt and ramp slot, the ramp table holds the colours. A tilt facing a light moves the
 * pixel one or two tones up, facing away one or two down, in clean bands (no dither: thin
 * struts would turn to checkerboards). Outlines, glows and effects are marked unlit and keep
 * their colour. Rotation and scale come from screen-space derivatives of the texture coordinates, so batching is
 * kept (no per-sprite uniforms). Tints still apply after lighting; a solid tint fill (hit flash) is never lit.
 */

const FRAG = `#extension GL_OES_standard_derivatives : enable
#define SHADER_NAME BELTBORN_SPRITE_LIGHT_FS
#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif

uniform sampler2D uMainSampler;
uniform sampler2D uLightSampler;
uniform sampler2D uRampSampler;
uniform vec2 uTexSize;
uniform vec2 uSun;
uniform vec4 uLights[${MAX_LOCAL_LIGHTS}];

varying vec2 outTexCoord;
varying float outTexId;
varying float outTintEffect;
varying vec4 outTint;

void main () {
  vec4 texture = texture2D(uMainSampler, outTexCoord);
  if (outTintEffect == 0.0 && texture.a > 0.5) {
    vec4 data = texture2D(uLightSampler, outTexCoord);
    float code = floor(data.b * 255.0 + 0.5);
    if (code > 0.5) {
      vec2 n = (floor(data.rg * 255.0 + 0.5) - 128.0) / 127.0;
      // Sprite-space tilt to screen space (gl_FragCoord, y up): the transpose of d(texel)/d(screen).
      vec2 dx = dFdx(outTexCoord) * uTexSize;
      vec2 dy = dFdy(outTexCoord) * uTexSize;
      vec2 ns = vec2(dot(dx, n), dot(dy, n));
      float l = length(ns);
      ns = l > 0.0001 ? ns * (length(n) / l) : vec2(0.0);
      float d = dot(ns, uSun);
      vec2 frag = gl_FragCoord.xy;
      for (int i = 0; i < ${MAX_LOCAL_LIGHTS}; i++) {
        vec4 light = uLights[i];
        if (light.z <= 0.0) break;
        vec2 to = light.xy - frag;
        float dist = length(to);
        if (dist < light.z) {
          float f = (1.0 - dist / light.z) * light.w;
          d += f * (0.35 + dot(ns, to / max(dist, 1.0)) * 1.4);
        }
      }
      float v = d * 2.0;
      float shift = v > 1.75 ? 2.0 : v > 0.75 ? 1.0 : v < -1.75 ? -2.0 : v < -0.75 ? -1.0 : 0.0;
      if (shift != 0.0) {
        float slot = code - 1.0;
        float ramp = floor(slot / 8.0);
        float tone = clamp(slot - ramp * 8.0 + shift, 0.0, 7.0);
        texture.rgb = texture2D(uRampSampler, vec2((tone + 0.5) / 8.0, (ramp + 0.5) / 32.0)).rgb;
      }
    }
  }
  vec4 texel = vec4(outTint.bgr * outTint.a, outTint.a);
  vec4 color = texture * texel;
  if (outTintEffect == 1.0) color.rgb = mix(texture.rgb, outTint.bgr * outTint.a, texture.a);
  else if (outTintEffect == 2.0) color = texel;
  gl_FragColor = color;
}
`;

export const SPRITE_LIGHT_PIPELINE = 'BeltbornSpriteLight';

type Wrapper = Phaser.Renderer.WebGL.Wrappers.WebGLTextureWrapper;

/** Whether this browser's WebGL can run the shader (it needs screen-space derivatives). */
export function spriteLightSupported(renderer: Phaser.Renderer.WebGL.WebGLRenderer): boolean {
  return renderer.getExtension('OES_standard_derivatives') !== null;
}

export class SpriteLightPipeline extends Phaser.Renderer.WebGL.Pipelines.MultiPipeline {
  /**
   * Each lit atlas (the sprites, the ship pose frames) with its light data, laid out like it, and its size in texels.
   * Set by the scene once the textures are loaded.
   */
  readonly sources = new Map<Wrapper, { readonly light: Wrapper; readonly size: readonly [number, number] }>();
  rampTexture: Wrapper | null = null;
  /** Light data for any other texture (a damage look drawn on a canvas, say): every pixel unlit. */
  noLight: Wrapper | null = null;
  /** Toward the star on screen (y down), times its strength; [0, 0] switches the star off. */
  sun: readonly [number, number] = [0, 0];
  /** Local lights in world units, already picked for this frame. */
  lights: readonly LocalLight[] = [];
  /** The scene whose camera places the lights. */
  owner: Phaser.Scene | null = null;
  private readonly lightData = new Float32Array(MAX_LOCAL_LIGHTS * 4);
  private currentLight: Wrapper | null = null;

  constructor(game: Phaser.Game) {
    super({ game, name: SPRITE_LIGHT_PIPELINE, fragShader: FRAG });
  }

  override boot(): void {
    Phaser.Renderer.WebGL.WebGLPipeline.prototype.boot.call(this);
    this.set1i('uMainSampler', 0);
    this.set1i('uLightSampler', 1);
    this.set1i('uRampSampler', 2);
  }

  override onRender(scene: Phaser.Scene, camera: Phaser.Cameras.Scene2D.Camera): void {
    if (scene !== this.owner) return;
    const height = this.renderer.height;
    const zoom = camera.zoom;
    this.lightData.fill(0);
    const point = new Phaser.Math.Vector2();
    this.lights.slice(0, MAX_LOCAL_LIGHTS).forEach((l, i) => {
      (camera as unknown as { matrix: Phaser.GameObjects.Components.TransformMatrix }).matrix.transformPoint(l.x, l.y, point);
      this.lightData[i * 4] = point.x - camera.scrollX * zoom;
      this.lightData[i * 4 + 1] = height - (point.y - camera.scrollY * zoom);
      this.lightData[i * 4 + 2] = l.radius * zoom;
      this.lightData[i * 4 + 3] = l.strength;
    });
    this.set1i('uMainSampler', 0);
    this.set1i('uLightSampler', 1);
    this.set1i('uRampSampler', 2);
    // Screen y runs down in the game and up in gl_FragCoord.
    this.set2f('uSun', this.sun[0], -this.sun[1]);
    this.set4fv('uLights', this.lightData);
  }

  private bindFor(texture: Wrapper): void {
    const source = this.sources.get(texture);
    const light = source?.light ?? this.noLight ?? texture;
    if (this.currentBatch === null || this.currentTexture !== texture || this.currentLight !== light) {
      this.flush();
      // The light data's texel size follows the atlas being drawn (set after the flush, before this batch's vertices).
      const size = source?.size ?? [texture.width, texture.height];
      this.set2f('uTexSize', size[0], size[1]);
      this.createBatch(texture);
      this.addTextureToBatch(light);
      this.addTextureToBatch(this.rampTexture ?? texture);
      this.currentLight = light;
    }
  }

  override setTexture2D(texture?: Wrapper): number {
    this.bindFor(texture ?? this.renderer.whiteTexture);
    return 0;
  }

  override setGameObject(gameObject: Phaser.GameObjects.GameObject & { frame: Phaser.Textures.Frame }, frame?: Phaser.Textures.Frame): number {
    this.bindFor((frame ?? gameObject.frame).glTexture);
    return 0;
  }

  override onAfterFlush(): void {
    this.currentLight = null;
  }
}
