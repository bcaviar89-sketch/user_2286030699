import {
  DateStampColor,
  FilterFamily,
  NeonSubPreset,
  WhiteBalanceOption,
} from '../types/camera';
import { FILTER_DEFINITIONS, getNeonPresetSpec } from './filterDefinitions';
import { getStampFillColor, getWhiteBalanceTint } from '../utils/formatters';

export interface ShaderParams {
  filterFamily: FilterFamily;
  neonPreset: NeonSubPreset;
  filterIntensity: number; // 0..100
  brightness: number; // -100..100
  contrast: number; // -100..100
  saturation: number; // -100..100
  sharpness: number; // 0..100
  exposureEv: number; // -2..+2
  isoNoise: number; // 0..1
  whiteBalance: WhiteBalanceOption;
  focusBlur: number; // 0..1
  portraitBlur: number; // 0..1
  skinTone: number; // -1..1
  portraitLight: number; // 0..1
  faceSmooth: number; // 0..1
  filmGrain: number; // 0..1
  zoom: number; // 1..4
  mirrorHorizontal: boolean;
  nightBoost: number; // 0..1
  dateStampEnabled: boolean;
  dateStampText: string;
  dateStampColor: DateStampColor;
  timeSec: number;
}

const VERTEX_SHADER_SRC = `
attribute vec2 a_position;
attribute vec2 a_texCoord;
varying vec2 v_texCoord;
void main() {
  gl_Position = vec4(a_position, 0.0, 1.0);
  v_texCoord = a_texCoord;
}
`;

const FRAGMENT_SHADER_SRC = `
precision mediump float;
uniform sampler2D u_image;
uniform vec2 u_texelSize;
uniform float u_zoom;
uniform float u_mirror;
uniform float u_exposure;
uniform float u_brightness;
uniform float u_contrast;
uniform float u_saturation;
uniform float u_sharpness;
uniform vec3 u_wb;
uniform int u_filterId;
uniform float u_filterIntensity;
uniform vec3 u_neonShadow;
uniform vec3 u_neonMid;
uniform vec3 u_neonHighlight;
uniform float u_neonGlow;
uniform float u_focusBlur;
uniform float u_portraitBlur;
uniform float u_skinTone;
uniform float u_portraitLight;
uniform float u_faceSmooth;
uniform float u_grain;
uniform float u_nightBoost;
uniform float u_time;

varying vec2 v_texCoord;

float rand(vec2 co) {
  return fract(sin(dot(co.xy, vec2(12.9898, 78.233))) * 43758.5453);
}

vec3 rgb2yuv(vec3 c) {
  float y = dot(c, vec3(0.299, 0.587, 0.114));
  float u = (c.b - y) * 0.493;
  float v = (c.r - y) * 0.877;
  return vec3(y, u, v);
}

void main() {
  vec2 uv = v_texCoord;
  if (u_mirror > 0.5) {
    uv.x = 1.0 - uv.x;
  }

  // Digital/optical zoom centered
  uv = (uv - 0.5) / max(u_zoom, 1.0) + 0.5;

  // VHS subtle horizontal wobble
  if (u_filterId == 3 && u_filterIntensity > 0.01) {
    float wave = sin(uv.y * 55.0 + u_time * 7.0) * 0.0022 * u_filterIntensity;
    float tear = step(0.985, sin(uv.y * 8.0 + u_time * 2.5)) * 0.008 * u_filterIntensity;
    uv.x += wave + tear;
  }

  uv = clamp(uv, 0.001, 0.999);

  // Sample center + 4-tap neighborhood for blur, sharpening, and face smoothing
  vec3 col = texture2D(u_image, uv).rgb;
  float distCenter = length((v_texCoord - 0.5) * vec2(1.25, 1.0));
  float radialBokeh = smoothstep(0.26, 0.72, distCenter) * u_portraitBlur;
  float blurRadius = (u_focusBlur * 3.8) + (radialBokeh * 5.2);

  if (blurRadius > 0.05 || u_faceSmooth > 0.02 || u_sharpness > 0.02 || u_neonGlow > 0.02) {
    float r = max(blurRadius, 1.25);
    vec3 c1 = texture2D(u_image, clamp(uv + vec2(u_texelSize.x * r, 0.0), 0.001, 0.999)).rgb;
    vec3 c2 = texture2D(u_image, clamp(uv - vec2(u_texelSize.x * r, 0.0), 0.001, 0.999)).rgb;
    vec3 c3 = texture2D(u_image, clamp(uv + vec2(0.0, u_texelSize.y * r), 0.001, 0.999)).rgb;
    vec3 c4 = texture2D(u_image, clamp(uv - vec2(0.0, u_texelSize.y * r), 0.001, 0.999)).rgb;
    vec3 avg = (c1 + c2 + c3 + c4) * 0.25;

    if (blurRadius > 0.05) {
      float blend = clamp(blurRadius * 0.16, 0.0, 0.85);
      col = mix(col, avg, blend);
    }

    // Face Smooth: softens mid-frequency skin variance while preserving strong edges
    if (u_faceSmooth > 0.02) {
      float diff = length(col - avg);
      float edgeMask = 1.0 - smoothstep(0.04, 0.18, diff);
      col = mix(col, avg, edgeMask * u_faceSmooth * 0.75);
    }

    // Sharpness unsharp mask
    if (u_sharpness > 0.02) {
      col = col + (col - avg) * (u_sharpness * 1.15);
    }

    // Neon highlight halation bloom
    if (u_filterId == 1 && u_filterIntensity > 0.01) {
      float lumaAvg = dot(avg, vec3(0.299, 0.587, 0.114));
      float bloom = smoothstep(0.52, 0.95, lumaAvg) * u_neonGlow * u_filterIntensity;
      col += avg * u_neonHighlight * bloom * 0.85;
    }
  }

  // VHS chroma shift
  if (u_filterId == 3 && u_filterIntensity > 0.01) {
    float shift = 0.0045 * u_filterIntensity;
    float rChan = texture2D(u_image, clamp(uv + vec2(shift, 0.0), 0.001, 0.999)).r;
    float bChan = texture2D(u_image, clamp(uv - vec2(shift, 0.0), 0.001, 0.999)).b;
    col = mix(col, vec3(rChan, col.g, bChan), 0.75 * u_filterIntensity);
  }

  // Exposure + White Balance + Night Boost
  col *= pow(2.0, u_exposure);
  col *= u_wb;
  if (u_nightBoost > 0.01) {
    col = mix(col, pow(max(col, 0.0), vec3(0.76)) * 1.28, u_nightBoost);
  }

  // Portrait Light (soft center key lift) & Skin Tone warmth
  if (u_portraitLight > 0.01) {
    float centerGlow = 1.0 - smoothstep(0.05, 0.75, distCenter);
    col += vec3(0.18, 0.16, 0.14) * centerGlow * u_portraitLight;
  }
  if (abs(u_skinTone) > 0.01) {
    col.r += u_skinTone * 0.07;
    col.g += u_skinTone * 0.025;
    col.b -= u_skinTone * 0.055;
  }

  // Base adjustments: Brightness, Contrast, Saturation
  col += u_brightness;
  col = (col - 0.5) * (1.0 + u_contrast) + 0.5;
  float luma = dot(col, vec3(0.299, 0.587, 0.114));
  col = mix(vec3(luma), col, 1.0 + u_saturation);

  // Apply selected filter family
  vec3 filtered = col;
  float l = clamp(dot(col, vec3(0.299, 0.587, 0.114)), 0.0, 1.0);

  if (u_filterId == 1) {
    // NeonFilter: Split tone shadows -> mids -> highlights + vivid chroma punch
    vec3 tint = mix(u_neonShadow, u_neonMid, smoothstep(0.08, 0.55, l));
    tint = mix(tint, u_neonHighlight, smoothstep(0.55, 0.95, l));
    filtered = mix(col, col * 0.65 + tint * (0.45 + l * 0.65), 0.72);
    float fl = dot(filtered, vec3(0.299, 0.587, 0.114));
    filtered = mix(vec3(fl), filtered, 1.25);
  } else if (u_filterId == 2) {
    // CCDFilter: Crisp 2003 digicam contrast, cool highlights, slight cyan shadow shift
    filtered = (col - 0.48) * 1.18 + 0.5;
    filtered.b += 0.04 * (1.0 - l);
    filtered.g += 0.02 * l;
    filtered = clamp(filtered, 0.0, 1.0);
    // Subtle highlight clip characteristic of early CCD sensors
    filtered = mix(filtered, vec3(1.0), smoothstep(0.88, 1.0, l) * 0.28);
  } else if (u_filterId == 3) {
    // VHSFilter: Lifted blacks, scanlines, slightly washed analog palette
    float scan = sin(v_texCoord.y * 420.0) * 0.045;
    filtered = col * 0.92 + vec3(0.05, 0.04, 0.06);
    float fl = dot(filtered, vec3(0.299, 0.587, 0.114));
    filtered = mix(vec3(fl), filtered, 0.82) - scan;
  } else if (u_filterId == 4) {
    // KodakFilter: Warm golden midtones, rich reds, gentle shadow lift
    filtered = vec3(
      col.r * 1.08 + 0.03,
      col.g * 1.02 + 0.015,
      col.b * 0.90 + 0.02 * (1.0 - l)
    );
    filtered = (filtered - 0.5) * 1.06 + 0.51;
  } else if (u_filterId == 5) {
    // FujiFilter: Cool emerald-cyan shadows, clean skin highlights
    filtered = vec3(
      col.r * 0.96,
      col.g * 1.05 + 0.015 * (1.0 - l),
      col.b * 1.06 + 0.025 * (1.0 - l)
    );
    filtered = (filtered - 0.5) * 1.09 + 0.5;
  }

  col = mix(col, filtered, u_filterIntensity);

  // Film grain + ISO sensor noise
  float totalNoise = clamp(u_grain * 0.11 + (u_filterId == 2 ? 0.025 * u_filterIntensity : 0.0), 0.0, 0.18);
  if (totalNoise > 0.002) {
    float n = (rand(v_texCoord * 512.0 + fract(u_time) * 31.7) - 0.5) * totalNoise;
    col += n;
  }

  gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

export class ShaderProcessor {
  private glCanvas: HTMLCanvasElement;
  private gl: WebGLRenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private texture: WebGLTexture | null = null;

  constructor() {
    this.glCanvas = document.createElement('canvas');
    this.initWebGL();
  }

  private initWebGL(): void {
    const gl = this.glCanvas.getContext('webgl', {
      preserveDrawingBuffer: true,
      antialias: false,
    });
    if (!gl) return;

    const vs = this.compileShader(gl, gl.VERTEX_SHADER, VERTEX_SHADER_SRC);
    const fs = this.compileShader(gl, gl.FRAGMENT_SHADER, FRAGMENT_SHADER_SRC);
    if (!vs || !fs) return;

    const program = gl.createProgram();
    if (!program) return;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;

    gl.useProgram(program);

    const posBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );
    const posLoc = gl.getAttribLocation(program, 'a_position');
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    const texBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, texBuf);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([0, 1, 1, 1, 0, 0, 0, 0, 1, 1, 1, 0]),
      gl.STATIC_DRAW
    );
    const texLoc = gl.getAttribLocation(program, 'a_texCoord');
    gl.enableVertexAttribArray(texLoc);
    gl.vertexAttribPointer(texLoc, 2, gl.FLOAT, false, 0, 0);

    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);

    this.gl = gl;
    this.program = program;
    this.texture = tex;
  }

  private compileShader(
    gl: WebGLRenderingContext,
    type: number,
    src: string
  ): WebGLShader | null {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, src);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      gl.deleteShader(shader);
      return null;
    }
    return shader;
  }

  /**
   * Renders a source (video, image, or offscreen canvas) into targetCanvas
   * with center-crop aspect matching, real-time WebGL shader, and optional LCD Date Stamp.
   */
  renderFrame(
    source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
    targetCanvas: HTMLCanvasElement,
    params: ShaderParams
  ): void {
    const srcW =
      source instanceof HTMLVideoElement
        ? source.videoWidth
        : source instanceof HTMLImageElement
        ? source.naturalWidth
        : source.width;
    const srcH =
      source instanceof HTMLVideoElement
        ? source.videoHeight
        : source instanceof HTMLImageElement
        ? source.naturalHeight
        : source.height;

    if (!srcW || !srcH || targetCanvas.width === 0 || targetCanvas.height === 0) return;

    const outW = targetCanvas.width;
    const outH = targetCanvas.height;

    // Cover-crop source to match target aspect ratio cleanly before shader
    if (this.glCanvas.width !== outW || this.glCanvas.height !== outH) {
      this.glCanvas.width = outW;
      this.glCanvas.height = outH;
    }

    const targetCtx = targetCanvas.getContext('2d');
    if (!targetCtx) return;

    // Step 1: Draw cover-cropped source into a staging 2D canvas if source aspect differs
    const srcAspect = srcW / srcH;
    const outAspect = outW / outH;
    let sx = 0;
    let sy = 0;
    let sw = srcW;
    let sh = srcH;
    if (srcAspect > outAspect) {
      sw = Math.round(srcH * outAspect);
      sx = Math.round((srcW - sw) / 2);
    } else if (srcAspect < outAspect) {
      sh = Math.round(srcW / outAspect);
      sy = Math.round((srcH - sh) / 2);
    }

    if (this.gl && this.program && this.texture) {
      const gl = this.gl;
      const prog = this.program;

      // Upload cropped frame via temporary 2D surface when needed
      targetCtx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);

      gl.viewport(0, 0, outW, outH);
      gl.useProgram(prog);
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, targetCanvas);

      const filterDef =
        FILTER_DEFINITIONS.find((f) => f.family === params.filterFamily) ??
        FILTER_DEFINITIONS[0];
      const neonSpec = getNeonPresetSpec(params.neonPreset);
      const wbTint = getWhiteBalanceTint(params.whiteBalance);

      gl.uniform2f(gl.getUniformLocation(prog, 'u_texelSize'), 1 / outW, 1 / outH);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_zoom'), params.zoom);
      gl.uniform1f(
        gl.getUniformLocation(prog, 'u_mirror'),
        params.mirrorHorizontal ? 1.0 : 0.0
      );
      gl.uniform1f(gl.getUniformLocation(prog, 'u_exposure'), params.exposureEv);
      gl.uniform1f(
        gl.getUniformLocation(prog, 'u_brightness'),
        params.brightness / 220
      );
      gl.uniform1f(gl.getUniformLocation(prog, 'u_contrast'), params.contrast / 120);
      gl.uniform1f(
        gl.getUniformLocation(prog, 'u_saturation'),
        params.saturation / 100
      );
      gl.uniform1f(gl.getUniformLocation(prog, 'u_sharpness'), params.sharpness / 100);
      gl.uniform3f(
        gl.getUniformLocation(prog, 'u_wb'),
        wbTint[0],
        wbTint[1],
        wbTint[2]
      );
      gl.uniform1i(gl.getUniformLocation(prog, 'u_filterId'), filterDef.shaderId);
      gl.uniform1f(
        gl.getUniformLocation(prog, 'u_filterIntensity'),
        params.filterIntensity / 100
      );
      gl.uniform3fv(
        gl.getUniformLocation(prog, 'u_neonShadow'),
        neonSpec.shadowTint
      );
      gl.uniform3fv(gl.getUniformLocation(prog, 'u_neonMid'), neonSpec.midTint);
      gl.uniform3fv(
        gl.getUniformLocation(prog, 'u_neonHighlight'),
        neonSpec.highlightTint
      );
      gl.uniform1f(gl.getUniformLocation(prog, 'u_neonGlow'), neonSpec.glowAmount);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_focusBlur'), params.focusBlur);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_portraitBlur'), params.portraitBlur);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_skinTone'), params.skinTone);
      gl.uniform1f(
        gl.getUniformLocation(prog, 'u_portraitLight'),
        params.portraitLight
      );
      gl.uniform1f(gl.getUniformLocation(prog, 'u_faceSmooth'), params.faceSmooth);
      gl.uniform1f(
        gl.getUniformLocation(prog, 'u_grain'),
        Math.min(1, params.filmGrain + params.isoNoise * 0.55)
      );
      gl.uniform1f(gl.getUniformLocation(prog, 'u_nightBoost'), params.nightBoost);
      gl.uniform1f(gl.getUniformLocation(prog, 'u_time'), params.timeSec);

      gl.drawArrays(gl.TRIANGLES, 0, 6);
      targetCtx.drawImage(this.glCanvas, 0, 0, outW, outH);
    } else {
      // 2D fallback if WebGL is unavailable
      targetCtx.save();
      if (params.mirrorHorizontal) {
        targetCtx.translate(outW, 0);
        targetCtx.scale(-1, 1);
      }
      targetCtx.filter = `brightness(${100 + params.brightness * 0.5 + params.exposureEv * 18}%) contrast(${
        100 + params.contrast * 0.6
      }%) saturate(${100 + params.saturation}%)`;
      targetCtx.drawImage(source, sx, sy, sw, sh, 0, 0, outW, outH);
      targetCtx.restore();
    }

    // Overlay retro LCD Date Stamp (e.g. 12/03/2003 18:42)
    if (params.dateStampEnabled && params.dateStampText) {
      const fontSize = Math.max(13, Math.round(outH * 0.036));
      targetCtx.save();
      targetCtx.font = `700 ${fontSize}px "Space Mono", monospace`;
      targetCtx.textAlign = 'right';
      targetCtx.textBaseline = 'bottom';
      const stampColor = getStampFillColor(params.dateStampColor);
      targetCtx.shadowColor = 'rgba(0, 0, 0, 0.85)';
      targetCtx.shadowBlur = Math.max(3, Math.round(fontSize * 0.25));
      targetCtx.fillStyle = stampColor;
      const padX = Math.round(outW * 0.035);
      const padY = Math.round(outH * 0.042);
      targetCtx.fillText(params.dateStampText, outW - padX, outH - padY);
      targetCtx.restore();
    }
  }
}

export const sharedShaderProcessor = new ShaderProcessor();
