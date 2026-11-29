const form = document.getElementById('form');
const input = document.getElementById('video');
const drop = document.getElementById('drop');
const dropText = document.getElementById('drop-text');
const submit = document.getElementById('submit');
const status = document.getElementById('status');
const result = document.getElementById('result');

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

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!input.files[0]) return;

  submit.disabled = true;
  setStatus('Convertendo… isso pode levar alguns segundos.');
  result.hidden = true;

  const data = new FormData(form);
  try {
    const res = await fetch('/api/convert', { method: 'POST', body: data });
    const body = await res.json();
    if (!res.ok) throw new Error(body.error || 'Erro ao converter.');

    document.getElementById('sticker').src = body.stickerUrl;
    document.getElementById('sticker-info').textContent =
      `${body.stickerKB} KB, ${body.seconds} s, 512×512. Limite do WhatsApp: 500 KB.`;
    document.getElementById('sticker-link').href = body.stickerUrl;
    document.getElementById('preview-video').src = body.videoUrl;
    document.getElementById('video-link').href = body.videoUrl;
    result.hidden = false;
    setStatus('Pronto!');
  } catch (err) {
    setStatus(err.message, true);
  } finally {
    submit.disabled = false;
  }
});
