// Argumentos do ffmpeg para a conversão no navegador (ffmpeg.wasm).
// Mesmas regras de src/convert.js: figurinha WebP 512x512 até 500 KB, sem som,
// e um MP4 com o som original para mandar como vídeo comum.

export const SIZE = 512;
export const MAX_BYTES = 500 * 1024; // limite do WhatsApp para figurinha animada
export const MAX_SECONDS = 8; // o WhatsApp aceita até 10s; deixamos folga
// Tentativas em ordem, da melhor para a mais leve. Menos passos que no servidor,
// porque cada tentativa no navegador é mais lenta.
export const STICKER_STEPS = [
  { fps: 15, quality: 75 },
  { fps: 15, quality: 50 },
  { fps: 12, quality: 40 },
  { fps: 10, quality: 30 },
  { fps: 8, quality: 20 },
];

export function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

export function normalizeOptions({ start, duration, fit } = {}) {
  return {
    start: clamp(Number(start) || 0, 0, 3600),
    duration: clamp(Number(duration) || 6, 1, MAX_SECONDS),
    fit: fit === 'cover' ? 'cover' : 'contain',
  };
}

// "contain" mantém tudo com fundo transparente; "cover" preenche e corta as bordas.
export function videoFilter(fit, fps, padColor = '0x00000000', pixelFormat = 'rgba') {
  const base =
    fit === 'cover'
      ? `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=increase,crop=${SIZE}:${SIZE}`
      : `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=decrease,pad=${SIZE}:${SIZE}:(ow-iw)/2:(oh-ih)/2:color=${padColor}`;
  return `${base},fps=${fps},format=${pixelFormat}`;
}

export function stickerArgs(input, output, options, { fps, quality }) {
  const { start, duration, fit } = normalizeOptions(options);
  return [
    '-ss', String(start),
    '-i', input,
    '-t', String(duration),
    '-vf', videoFilter(fit, fps),
    '-an',
    '-c:v', 'libwebp_anim',
    '-lossless', '0',
    '-q:v', String(quality),
    '-compression_level', '4',
    '-loop', '0',
    '-vsync', '0',
    '-y', output,
  ];
}

export function videoArgs(input, output, options) {
  const { start, duration, fit } = normalizeOptions(options);
  return [
    '-ss', String(start),
    '-i', input,
    '-t', String(duration),
    '-vf', videoFilter(fit, 30, 'black', 'yuv420p'),
    '-c:v', 'libx264',
    '-preset', 'ultrafast',
    '-crf', '26',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    '-y', output,
  ];
}
