// A conversão roda no navegador da pessoa (ffmpeg.wasm): o vídeo não sai do aparelho.
import { FFmpeg } from './vendor/ffmpeg/index.js';
import { fetchFile, toBlobURL } from './vendor/util/index.js';
import { MAX_BYTES, STICKER_STEPS, normalizeOptions, stickerArgs, videoArgs } from './sticker-args.mjs';

const CORE_BASE = 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm';
const MAX_UPLOAD = 200 * 1024 * 1024; // 200 MB

const form = document.getElementById('form');
const input = document.getElementById('video');
const drop = document.getElementById('drop');
const dropText = document.getElementById('drop-text');
const submit = document.getElementById('submit');
const status = document.getElementById('status');
const result = document.getElementById('result');

let ffmpeg = null;
let objectUrls = [];

function setStatus(text, isError = false) {
  status.textContent = text;
  status.classList.toggle('erro', isError);
}

function pickFile(file) {
  if (!file) return;
  if (!file.type.startsWith('video/')) {
    setStatus('Envie um arquivo de vídeo.', true);
    return;
  }
  if (file.size > MAX_UPLOAD) {
    setStatus('O vídeo passa de 200 MB. Corte um trecho menor antes.', true);
    return;
  }
  const dt = new DataTransfer();
  dt.items.add(file);
  input.files = dt.files;
  dropText.textContent = file.name;
  submit.disabled = false;
  setStatus('');
}

input.addEventListener('change', () => pickFile(input.files[0]));

['dragenter', 'dragover'].forEach((ev) =>
  drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add('over'); })
);
['dragleave', 'drop'].forEach((ev) =>
  drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.remove('over'); })
);
drop.addEventListener('drop', (e) => pickFile(e.dataTransfer.files[0]));

// Baixa o ffmpeg (~30 MB) só na primeira conversão; depois fica no cache do navegador.
async function loadFFmpeg() {
  if (ffmpeg) return ffmpeg;
  setStatus('Carregando o conversor (só na primeira vez, cerca de 30 MB)…');
  const instance = new FFmpeg();
  await instance.load({
    coreURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.js`, 'text/javascript'),
    wasmURL: await toBlobURL(`${CORE_BASE}/ffmpeg-core.wasm`, 'application/wasm'),
  });
  ffmpeg = instance;
  return ffmpeg;
}

async function exec(args) {
  const code = await ffmpeg.exec(args);
  if (code !== 0) throw new Error('Não consegui converter este vídeo. Tente outro arquivo.');
}

function urlFor(data, type) {
  const url = URL.createObjectURL(new Blob([data.buffer], { type }));
  objectUrls.push(url);
  return url;
}

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const file = input.files[0];
  if (!file) return;

  submit.disabled = true;
  result.hidden = true;
  objectUrls.forEach((url) => URL.revokeObjectURL(url));
  objectUrls = [];

  const options = normalizeOptions(Object.fromEntries(new FormData(form)));
  const ext = (file.name.match(/\.[a-z0-9]+$/i) || ['.mp4'])[0].toLowerCase();
  const source = `entrada${ext}`;

  try {
    await loadFFmpeg();
    await ffmpeg.writeFile(source, await fetchFile(file));

    let sticker = null;
    for (const [i, step] of STICKER_STEPS.entries()) {
      setStatus(`Criando a figurinha… (tentativa ${i + 1} de ${STICKER_STEPS.length})`);
      await exec(stickerArgs(source, 'figurinha.webp', options, step));
      const data = await ffmpeg.readFile('figurinha.webp');
      if (data.length <= MAX_BYTES) {
        sticker = data;
        break;
      }
    }
    if (!sticker) {
      throw new Error('Não consegui deixar a figurinha abaixo de 500 KB. Tente um trecho mais curto.');
    }

    setStatus('Criando o vídeo com som…');
    await exec(videoArgs(source, 'video-com-som.mp4', options));
    const video = await ffmpeg.readFile('video-com-som.mp4');

    const stickerUrl = urlFor(sticker, 'image/webp');
    const videoUrl = urlFor(video, 'video/mp4');
    document.getElementById('sticker').src = stickerUrl;
    document.getElementById('sticker-info').textContent =
      `${Math.round(sticker.length / 1024)} KB, ${options.duration} s, 512×512. Limite do WhatsApp: 500 KB.`;
    document.getElementById('sticker-link').href = stickerUrl;
    document.getElementById('preview-video').src = videoUrl;
    document.getElementById('video-link').href = videoUrl;
    result.hidden = false;
    setStatus('Pronto!');
  } catch (err) {
    console.error(err);
    setStatus(err.message || 'Erro ao converter.', true);
  } finally {
    for (const name of [source, 'figurinha.webp', 'video-com-som.mp4']) {
      await ffmpeg?.deleteFile(name).catch(() => {});
    }
    submit.disabled = false;
  }
});
