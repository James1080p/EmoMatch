# EmoMatch — cabine de expressões 🪞

Jogo de navegador estilo "filtro de Instagram": a câmera detecta a sua
expressão facial via IA (rodando localmente no navegador, com
`face-api.js` / TensorFlow.js) e compara com o emoji mostrado na tela.

- 10 níveis, cada um com um emoji diferente
- 60 segundos para completar o percurso inteiro
- Acertou a expressão? Sobe de nível automaticamente
- Tempo esgotado: "Uma pessoa de poucas expressões!" → tecla **espaço** volta ao início
- Completou os 10 níveis: tela de "Parabéns!" com fogos de artifício

## Como executar

⚠️ **Importante**: navegadores só liberam acesso à câmera (`getUserMedia`)
em páginas servidas por `http(s)://`, não em arquivos abertos diretamente
(`file://`). Por isso, rode um servidor local simples na pasta do projeto:

**Opção 1 — Python (já vem instalado na maioria dos sistemas):**
```bash
cd emomatch
python3 -m http.server 8000
```
Depois abra `http://localhost:8000` no navegador.

**Opção 2 — VS Code:**
Instale a extensão "Live Server" e clique em "Go Live" com `index.html`
aberto.

Na primeira vez, o navegador vai pedir permissão para usar a câmera —
aceite. Os modelos de IA (~2 MB) são baixados de um CDN público na
primeira execução, então é necessário ter internet.

## Estrutura dos arquivos

| Arquivo | Função |
|---|---|
| `index.html` | estrutura das 4 telas (início, jogo, derrota, vitória) |
| `style.css` | visual responsivo (tema "cabine de fotos" lilás/coral/amarelo/teal) |
| `script.js` | lógica do jogo, câmera e detecção de expressões |
| `assets/bg.png` | ilustração de fundo da tela inicial |

## Como funciona a detecção

O `face-api.js` (fork `@vladmandic/face-api`, carregado via CDN) analisa
o vídeo da webcam a cada ~350ms e retorna a probabilidade de 7 expressões:
`neutral`, `happy`, `sad`, `angry`, `fearful`, `disgusted`, `surprised`.

A expressão "vencedora" (maior probabilidade) é comparada com a expressão
esperada do nível atual. Se a confiança for ≥ 55%, o nível avança.

## Personalização rápida

Tudo fica no topo do `script.js`:

- **`LEVELS`** — troque os emojis, a ordem ou a expressão associada
  (use uma das 7 chaves acima).
- **`GAME_DURATION`** — duração total da partida (segundos).
- **`MATCH_THRESHOLD`** — confiança mínima para considerar acerto
  (0 a 1). Diminua para facilitar, aumente para dificultar.
- **`LOCK_DURATION`** — pausa (ms) entre um acerto e o próximo emoji.

Cores e fontes ficam nas variáveis `:root` em `style.css`.
