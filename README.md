# 🎬 CineCaos

Jogo multiplayer e colaborativo onde um grupo de amigos atua como uma equipe
de roteiristas criando, cena por cena, um filme absurdo com a ajuda da OpenAI.
Cada rodada o servidor gera uma frase narrativa (*"X aconteceu… e agora?"*),
os jogadores escrevem prompts para a próxima cena, o GPT Image gera as imagens,
os jogadores votam anonimamente e a cena vencedora vira parte oficial do filme.

> **Placeholder usado para o nome do jogo:** `CineCaos`. Sinta-se à vontade
> para trocar — basta substituir o termo nos arquivos `client/index.html`,
> `client/src/screens/*` e nos textos do README.

---

## 🧱 Stack

| Camada | Tecnologia |
|---|---|
| Frontend | React + Tailwind CSS + Vite |
| Backend | Node.js + Express + Socket.io |
| Geração de imagem | OpenAI `gpt-image-1` (referenciado como “GPT Image 2” no GDD) |
| Geração de narrativa | OpenAI `gpt-4o-mini` (configurável) |
| Estado da partida | In-memory (objeto JS no servidor) |
| Hospedagem | Render (Web Service único) |

---

## 📂 Estrutura

```
/
├── client/                  # Frontend React
│   ├── src/
│   │   ├── components/      # Card, Timer, Button
│   │   ├── screens/         # Home, Lobby, PromptScreen, Generation, Voting, Reveal, Transition, Slideshow
│   │   ├── hooks/           # useSocket, useTimer
│   │   ├── socket.js
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── tailwind.config.js
│   └── vite.config.js
│
├── server/                  # Backend Node.js
│   ├── game/
│   │   ├── state.js         # Salas, jogadores, estado em memória
│   │   ├── rounds.js        # Fluxo de rodadas, votação, desempate
│   │   └── prompts.json     # Banco de prompts iniciais
│   ├── services/
│   │   └── openai.js        # GPT Image + GPT texto
│   ├── socket/
│   │   └── events.js        # Handlers Socket.io
│   └── index.js             # Express + Socket.io + servir build do Vite
│
├── .env.example
├── package.json             # Deps do servidor + scripts de orquestração
└── README.md
```

---

## ⚙️ Setup local

### 1) Pré-requisitos

- Node.js **18+** (recomendado 20)
- Chave de API da OpenAI com acesso ao modelo de imagem (`gpt-image-1`)

### 2) Instalação

```bash
git clone <este-repo>
cd cinecaos
cp .env.example .env
# edite .env e coloque sua OPENAI_API_KEY

# instala server + client (postinstall instala client)
npm install
```

### 3) Rodando em desenvolvimento

Em dois terminais separados (ou usando `npm run dev` que roda os dois em
paralelo via `concurrently`):

**Servidor (porta 3001):**
```bash
node server/index.js
# ou, com auto-reload:
npm run dev:server
```

**Cliente (porta 5173 com proxy para o servidor):**
```bash
cd client
npm install   # apenas na primeira vez
npm run dev
```

Abra **http://localhost:5173** no navegador. O Vite faz proxy de `/socket.io`
e `/api` para `http://localhost:3001`, então o cliente já fala com o servidor
sem configuração extra.

Atalho para subir tudo de uma vez a partir da raiz:
```bash
npm run dev
```

### 4) Variáveis de ambiente (.env)

| Var | Default | Descrição |
|---|---|---|
| `OPENAI_API_KEY` | — | **Obrigatória.** Chave da OpenAI. |
| `PORT` | `3001` | Porta do servidor (preenchida pelo Render em prod). |
| `OPENAI_IMAGE_MODEL` | `gpt-image-1` | Modelo de imagem. O GDD pede “GPT Image 2”; a OpenAI disponibiliza como `gpt-image-1`. |
| `OPENAI_TEXT_MODEL` | `gpt-4o-mini` | Modelo de narrativa. |
| `PROMPT_TIMER_SECONDS` | `90` | Tempo da fase de escrita de prompt. |
| `VOTING_TIMER_SECONDS` | `45` | Tempo da fase de votação. |
| `CLIENT_ORIGIN` | `http://localhost:5173` | Origem permitida pelo CORS em dev. |

Se a variável `OPENAI_API_KEY` não estiver definida, o servidor não quebra:
ele entrega uma **imagem placeholder** e uma narrativa fallback, útil para
testar o fluxo sem queimar créditos.

---

## 🎮 Fluxo da partida

1. Host cria sala (com ou sem **modo teste**) e recebe um código + link.
2. Convidados entram pelo código ou pelo link compartilhável.
3. Host aperta **Iniciar partida** (mínimo 2 jogadores, ou 1 em modo teste).
4. Rodada começa com um prompt narrativo (banco de prompts na primeira
   rodada; gerado pela OpenAI nas seguintes, com o histórico como contexto).
5. Cada jogador escreve um prompt para a próxima cena dentro do timer.
6. Quando todos enviam (ou o tempo acaba), o servidor chama o GPT Image em
   paralelo. Se uma geração falha, retenta uma vez; se falha de novo, usa
   uma imagem placeholder.
7. Tela de votação: cartas anônimas. Jogador não vota na própria.
8. Em caso de empate: abre **duelo X1** entre as cenas empatadas.
9. Tela de **Reveal**: votos, autoria e cena vencedora com animação.
10. Tela de **Transição**: cena consolidada no filme + indicador da próxima
    rodada (na última: destaque **GRAND FINALE**).
11. Após 5 rodadas → **Slideshow Final** com todas as cenas vencedoras +
    placar final + botão **Jogar novamente**.

### Modo teste
- Permite jogar com 1 jogador ativo.
- Quando só o próprio jogador tem uma cena para votar, a fase de votação é
  pulada automaticamente (a única cena vence).

### Pontuação
- +1 ponto por cada voto recebido na fase de votação principal.
- +2 pontos bônus para o vencedor da rodada.

---

## 🔌 Eventos Socket.io

### Cliente → Servidor
| Evento | Payload |
|---|---|
| `create_room` | `{ playerName, testMode }` |
| `join_room` | `{ roomId, playerName }` |
| `start_game` | `{ roomId }` |
| `submit_prompt` | `{ roomId, promptText }` |
| `submit_vote` | `{ roomId, submissionId }` |
| `tiebreak_vote` | `{ roomId, submissionId }` |
| `next_round` | `{ roomId }` |
| `leave_room` | — |

### Servidor → Cliente
| Evento | Descrição |
|---|---|
| `room_updated` | Estado completo da sala (jogadores, status, histórico) |
| `round_started` | Início de rodada: narrativa, timer, lista de quem já enviou |
| `player_submitted` | Notifica que alguém enviou (sem revelar conteúdo) |
| `generating_images` | Sinaliza fase de geração |
| `voting_started` | Cenas anonimizadas para votação |
| `tiebreak_started` | Duelo X1 entre cenas empatadas |
| `reveal_started` | Reveal completo (votos + autoria + placar) |
| `round_ended` | Vencedora consolidada + transição |
| `game_finished` | Histórico completo + placar final |
| `vote_registered` / `tiebreak_vote_registered` | Confirmação local |
| `error` | Mensagens de erro |

---

## 🚀 Deploy no Render

O projeto foi pensado para rodar como **um único Web Service no Render**:
o Express serve a API + Socket.io e também os arquivos estáticos
gerados pelo Vite (`client/dist`).

1. Suba o repositório para o GitHub.
2. No Render → **New +** → **Web Service** → conecte o repositório.
3. Configure:
   - **Environment:** Node
   - **Build Command:** `npm install && npm run build`
   - **Start Command:** `node server/index.js`
   - **Plan:** Free (suficiente para testes; serviço hiberna após inatividade)
4. **Environment Variables** → adicione:
   - `OPENAI_API_KEY` = sua chave
   - (opcionais) `OPENAI_IMAGE_MODEL`, `OPENAI_TEXT_MODEL`,
     `PROMPT_TIMER_SECONDS`, `VOTING_TIMER_SECONDS`
   - `PORT` é preenchida automaticamente pelo Render.
5. **Deploy.** Render vai instalar deps do server (e via `postinstall`
   também do client), buildar o Vite e iniciar o `server/index.js`.
6. Acesse a URL do Render. A SPA serve a rota `/` e o Socket.io na mesma
   origem — não precisa configurar CORS de produção.

> **Importante sobre o Free Tier:** o estado das partidas é em memória.
> Quando o serviço hiberna ou reinicia, todas as salas são perdidas. Para
> partidas longas, considere upgrade ou um adapter externo (Redis) — fora
> do escopo deste projeto.

---

## 🧠 Decisões de implementação

Pontos onde o GDD/Tech doc deixaram espaço de interpretação e a decisão
tomada:

- **Modelo de imagem:** o documento cita “GPT Image 2”; a OpenAI publica o
  modelo como **`gpt-image-1`**. O nome do modelo é controlável via
  `OPENAI_IMAGE_MODEL`. O serviço aceita tanto `url` quanto `b64_json` no
  retorno, pois `gpt-image-1` retorna base64 por padrão.
- **Modelo de texto:** `gpt-4o-mini` (rápido e barato). Configurável via
  `OPENAI_TEXT_MODEL`.
- **Pontuação:** o GDD não define sistema de pontos. Adotamos +1 por voto
  recebido na fase principal e +2 bônus para o vencedor da rodada.
- **Banco de prompts iniciais:** 20 prompts em `server/game/prompts.json`,
  todos com final “… e agora?”.
- **Timer de votação:** o GDD descreve o timer da fase de prompt; estendemos
  para a fase de votação também (default 45 s), com auto-finalização quando
  o tempo acaba ou todos votam.
- **Transição:** auto-avança após 8 s; o host pode pular antes com um botão.
- **Tela inicial (Home):** o GDD lista 7 telas a partir do lobby; criamos
  uma 8ª tela (`Home`) para criar/entrar em sala — é o ponto de entrada
  necessário para qualquer fluxo multiplayer.
- **Reveal X Transition:** o servidor envia primeiro `reveal_started`
  (animação) e depois `round_ended` (transição). O host pode pular ambas
  com `next_round`.
- **Tiebreak com duplo empate:** se o duelo X1 também empatar, o vencedor é
  sorteado entre os top do duelo (decisão arbitrária, dificilmente cai aqui).
- **Reconexão:** se o socket cair durante uma fase ativa, ao reentrar o
  servidor reenvia o evento da fase atual para sincronizar o cliente.

---

## 🧪 Testando sem queimar créditos

Apague (ou não defina) `OPENAI_API_KEY` no `.env` e o servidor entrega
imagens placeholder e narrativas fallback. Todo o fluxo de salas, rodadas,
votação e desempate funciona normalmente.

---

## 📜 Licença

MIT — use, modifique e compartilhe à vontade.
