const express = require('express');
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs/promises');
const os = require('os');
const path = require('path');
const { makeSticker, makeVideoWithSound } = require('./src/convert');

const PORT = Number(process.env.PORT) || 8000;
const STORAGE = path.join(__dirname, 'storage');
const MAX_UPLOAD = 60 * 1024 * 1024; // 60 MB
const VIDEO_EXTS = ['.mp4', '.mov', '.webm', '.mkv', '.avi', '.3gp', '.m4v'];
const TTL_MS = 60 * 60 * 1000; // arquivos gerados somem depois de 1 hora

const app = express();
const upload = multer({
  dest: os.tmpdir(),
  limits: { fileSize: MAX_UPLOAD },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    const isVideo = file.mimetype.startsWith('video/') || VIDEO_EXTS.includes(ext);
    if (!isVideo) {
      return cb(new Error('Envie um arquivo de vídeo.'));
    }
    cb(null, true);
  },
});

app.use(express.static(path.join(__dirname, 'public')));
app.use('/files', express.static(STORAGE));

app.post('/api/convert', (req, res) => {
  upload.single('video')(req, res, async (err) => {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? 'O vídeo passa de 60 MB.' : err.message;
      return res.status(400).json({ error: msg });
    }
    if (!req.file) {
      return res.status(400).json({ error: 'Nenhum vídeo recebido.' });
    }

    const id = crypto.randomUUID();
    const dir = path.join(STORAGE, id);
    const options = {
      start: req.body.start,
      duration: req.body.duration,
      fit: req.body.fit === 'cover' ? 'cover' : 'contain',
    };

    try {
      await fs.mkdir(dir, { recursive: true });
      const sticker = await makeSticker({
        input: req.file.path,
        output: path.join(dir, 'figurinha.webp'),
        ...options,
      });
      const video = await makeVideoWithSound({
        input: req.file.path,
        output: path.join(dir, 'video-com-som.mp4'),
        ...options,
      });
      res.json({
        stickerUrl: `/files/${id}/figurinha.webp`,
        videoUrl: `/files/${id}/video-com-som.mp4`,
        stickerKB: Math.round(sticker.sizeBytes / 1024),
        videoKB: Math.round(video.sizeBytes / 1024),
        seconds: sticker.seconds,
      });
    } catch (e) {
      console.error('Falha na conversão:', e.message);
      await fs.rm(dir, { recursive: true, force: true });
      res.status(500).json({ error: e.message || 'Não consegui converter este vídeo.' });
    } finally {
      fs.rm(req.file.path, { force: true });
    }
  });
});

async function cleanup() {
  await fs.mkdir(STORAGE, { recursive: true });
  const now = Date.now();
  for (const name of await fs.readdir(STORAGE)) {
    const dir = path.join(STORAGE, name);
    const stat = await fs.stat(dir).catch(() => null);
    if (stat && now - stat.mtimeMs > TTL_MS) {
      await fs.rm(dir, { recursive: true, force: true });
    }
  }
}
setInterval(cleanup, 10 * 60 * 1000).unref();

if (require.main === module) {
  cleanup().then(() => {
    app.listen(PORT, () => console.log(`Figurinhas no ar em http://localhost:${PORT}`));
  });
}

module.exports = app;
