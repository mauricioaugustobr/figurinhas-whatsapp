// Teste de ponta a ponta: gera um vídeo de exemplo (com som) e converte.
const { test } = require('node:test');
const assert = require('assert');
const { execFileSync, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const FFMPEG = require('ffmpeg-static');
const { makeSticker, makeVideoWithSound, MAX_BYTES } = require('../src/convert');

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'figurinha-test-'));
const sample = path.join(dir, 'amostra.mp4');

test.before(() => {
  // 10 s de vídeo 4:3 com tom de áudio
  execFileSync(FFMPEG, [
    '-hide_banner', '-loglevel', 'error', '-y',
    '-f', 'lavfi', '-i', 'testsrc=size=640x480:rate=30:duration=10',
    '-f', 'lavfi', '-i', 'sine=frequency=440:duration=10',
    '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-shortest',
    sample,
  ]);
});

// Lê o tamanho do quadro do cabeçalho VP8X de um WebP animado
function webpSize(file) {
  const buf = fs.readFileSync(file);
  assert.strictEqual(buf.toString('ascii', 0, 4), 'RIFF');
  assert.strictEqual(buf.toString('ascii', 8, 12), 'WEBP');
  assert.strictEqual(buf.toString('ascii', 12, 16), 'VP8X');
  const width = buf.readUIntLE(24, 3) + 1;
  const height = buf.readUIntLE(27, 3) + 1;
  const animated = (buf[20] & 0x02) !== 0;
  return { width, height, animated };
}

test('figurinha animada 512x512, abaixo de 500 KB', async () => {
  const output = path.join(dir, 'figurinha.webp');
  const info = await makeSticker({ input: sample, output, start: 1, duration: 6 });
  assert.ok(info.sizeBytes <= MAX_BYTES, `tamanho ${info.sizeBytes}`);
  const { width, height, animated } = webpSize(output);
  assert.strictEqual(width, 512);
  assert.strictEqual(height, 512);
  assert.ok(animated, 'precisa ser animada');
});

test('figurinha em modo cover também sai 512x512', async () => {
  const output = path.join(dir, 'figurinha-cover.webp');
  await makeSticker({ input: sample, output, duration: 3, fit: 'cover' });
  const { width, height } = webpSize(output);
  assert.deepStrictEqual([width, height], [512, 512]);
});

test('vídeo MP4 com áudio', async () => {
  const output = path.join(dir, 'video-com-som.mp4');
  const info = await makeVideoWithSound({ input: sample, output, duration: 6 });
  assert.ok(info.sizeBytes > 0);
  // ffmpeg -i sem saída imprime as streams no stderr
  const probe = spawnSync(FFMPEG, ['-hide_banner', '-i', output]).stderr.toString();
  assert.match(probe, /Audio: aac/);
  assert.match(probe, /Video: h264/);
});

test.after(() => fs.rmSync(dir, { recursive: true, force: true }));
