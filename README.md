# Figurinhas para WhatsApp

Site que transforma um vídeo curto em figurinha animada 512×512 (WebP, até 500 KB) para o WhatsApp, e gera também uma versão MP4 com o som.

A conversão roda no navegador de quem usa, com [ffmpeg.wasm](https://github.com/ffmpegwasm/ffmpeg.wasm): o vídeo não é enviado para nenhum servidor. A pasta `public/` é um site estático e pode ser publicada em qualquer hospedagem de páginas (Cloudflare Pages, GitHub Pages, Netlify). Na primeira conversão o navegador baixa o ffmpeg (cerca de 30 MB) do jsDelivr.

## Como rodar

    npm install
    npm start        # http://localhost:8000 (ou PORT=8766 npm start)

## Testes

    npm test

## Observações

- O WhatsApp não reproduz som em figurinhas. O som vai só no MP4 gerado.
- A duração é limitada a 8 s e a figurinha é reduzida (fps e qualidade) até caber em 500 KB.
- O `server.js` também tem a rota `/api/convert`, que converte no servidor com o ffmpeg nativo (`src/convert.js`), para quem preferir hospedar com Node. Os arquivos gerados por ela são apagados depois de 1 hora (pasta `storage/`).
