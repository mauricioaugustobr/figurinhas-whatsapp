# Figurinhas para WhatsApp

Site que transforma um vídeo curto em figurinha animada 512×512 (WebP, até 500 KB) para o WhatsApp, e gera também uma versão MP4 com o som.

## Como rodar

    npm install
    npm start        # http://localhost:8000 (ou PORT=8766 npm start)

## Testes

    npm test

## Observações

- O WhatsApp não reproduz som em figurinhas. O som vai só no MP4 gerado.
- A duração é limitada a 8 s e a figurinha é reduzida (fps e qualidade) até caber em 500 KB.
- Arquivos gerados são apagados depois de 1 hora (pasta `storage/`).
