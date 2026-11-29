// Converte um vídeo em figurinha animada (WebP 512x512) para o WhatsApp,
// e também gera uma versão em MP4 com o som original.
// O WhatsApp não reproduz áudio em figurinhas: o som vai só no MP4.
const { execFile } = require('child_process');
const { promisify } = require('util');
const fs = require('fs/promises');
const path = require('path');

const execFileAsync = promisify(execFile);
const FFMPEG = require('ffmpeg-static');

const SIZE = 512;
const MAX_BYTES = 500 * 1024; // limite do WhatsApp para figurinha animada
const MAX_SECONDS = 8; // o WhatsApp aceita até 10s; deixamos folga
const QUALITY_STEPS = [75, 60, 45, 30, 20];
const FPS_STEPS = [15, 12, 10, 8];

function clamp(value, min, max) {
  return Math.min(Math.max(value, min), max);
}

// Ajusta o quadro ao 512x512. "contain" mantém tudo com fundo transparente;
// "cover" preenche o quadro e corta as bordas.
function videoFilter(fit, fps, padColor = '0x00000000', pixelFormat = 'rgba') {
  const base =
    fit === 'cover'
      ? `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=increase,crop=${SIZE}:${SIZE}`
      : `scale=${SIZE}:${SIZE}:force_original_aspect_ratio=decrease,pad=${SIZE}:${SIZE}:(ow-iw)/2:(oh-ih)/2:color=${padColor}`;
  return `${base},fps=${fps},format=${pixelFormat}`;
}

async function run(args) {
  return execFileAsync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args]);
}

async function getSize(file) {
  return (await fs.stat(file)).size;
}

// Gera a figurinha. Diminui qualidade e fps até caber em 500 KB.
async function makeSticker({ input, output, start = 0, duration = 6, fit = 'contain' }) {
  const seconds = clamp(Number(duration) || 6, 1, MAX_SECONDS);
  const from = clamp(Number(start) || 0, 0, 3600);
  let lastSize = 0;

  for (const fps of FPS_STEPS) {
    for (const quality of QUALITY_STEPS) {
      await run([
        '-ss', String(from),
        '-i', input,
        '-t', String(seconds),
        '-vf', videoFilter(fit, fps),
        '-an',
        '-c:v', 'libwebp_anim',
        '-lossless', '0',
        '-q:v', String(quality),
        '-compression_level', '4',
        '-loop', '0',
        '-vsync', '0',
        output,
      ]);
      lastSize = await getSize(output);
      if (lastSize <= MAX_BYTES) {
        return { sizeBytes: lastSize, fps, quality, seconds };
      }
    }
  }
  throw new Error(
    `Não consegui deixar a figurinha abaixo de 500 KB (ficou ${Math.round(lastSize / 1024)} KB). Tente um vídeo mais curto.`
  );
}

// Gera o MP4 com o som original, para enviar como vídeo (não como figurinha).
async function makeVideoWithSound({ input, output, start = 0, duration = 6, fit = 'contain' }) {
  const seconds = clamp(Number(duration) || 6, 1, MAX_SECONDS);
  const from = clamp(Number(start) || 0, 0, 3600);
  await run([
    '-ss', String(from),
    '-i', input,
    '-t', String(seconds),
    '-vf', videoFilter(fit, 30, 'black', 'yuv420p'),
    '-c:v', 'libx264',
    '-preset', 'veryfast',
    '-crf', '23',
    '-c:a', 'aac',
    '-b:a', '128k',
    '-movflags', '+faststart',
    output,
  ]);
  return { sizeBytes: await getSize(output), seconds };
}

module.exports = { makeSticker, makeVideoWithSound, MAX_BYTES, MAX_SECONDS };
