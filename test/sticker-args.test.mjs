import { test } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeOptions, stickerArgs, videoArgs, STICKER_STEPS, MAX_SECONDS } from '../public/sticker-args.mjs';

test('opções são limitadas ao que o WhatsApp aceita', () => {
  assert.deepEqual(normalizeOptions({ start: '-3', duration: '20', fit: 'x' }), {
    start: 0,
    duration: MAX_SECONDS,
    fit: 'contain',
  });
  assert.equal(normalizeOptions({ fit: 'cover' }).fit, 'cover');
});

test('figurinha sai em WebP animado 512x512, sem som', () => {
  const args = stickerArgs('in.mp4', 'out.webp', { duration: 4 }, STICKER_STEPS[0]);
  assert.ok(args.includes('libwebp_anim'));
  assert.ok(args.includes('-an'));
  assert.equal(args[args.indexOf('-t') + 1], '4');
  assert.match(args[args.indexOf('-vf') + 1], /scale=512:512.*pad=512:512.*fps=15/);
});

test('vídeo sai em MP4 com áudio AAC', () => {
  const args = videoArgs('in.mp4', 'out.mp4', { fit: 'cover' });
  assert.equal(args[args.indexOf('-c:a') + 1], 'aac');
  assert.match(args[args.indexOf('-vf') + 1], /crop=512:512/);
});
