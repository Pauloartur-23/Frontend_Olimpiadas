# Jogos · app

App (PWA pronto para virar app Android com TWA) para montar campeonatos e olimpíadas:
quem organiza cria uma **sala**, cadastra locais, horários, times e modalidades, e o app
monta a tabela sem dois jogos no mesmo lugar ou com o mesmo time ao mesmo tempo. Quem
participa entra pelo **código de 6 letras** e acompanha jogos, placar e classificação.

Vue 3 + Vite + TypeScript + Pinia + vue-router, sem biblioteca de componentes.
O back-end é o repositório `Backend_Olimpiadas` (Django).

## Rodar no computador

```bash
cp .env.example .env      # ajuste se precisar
npm install
npm run dev               # http://localhost:5173
```

O Vite repassa `/api` para o back-end (`VITE_PROXY_TARGET`, padrão `http://127.0.0.1:8000`).
Assim o login por cookie funciona sem CORS.

| Variável | Para quê |
| --- | --- |
| `VITE_API_URL` | Caminho da API. Deixe `/api/v1`. |
| `VITE_PROXY_TARGET` | Onde o back-end roda no dev. |
| `VITE_GOOGLE_CLIENT_ID` | ID do cliente OAuth do Google (o mesmo `GOOGLE_CLIENT_ID` do back-end). Sem ele, o botão do Google avisa que não está configurado. |

## Comandos

- `npm run dev` · servidor de desenvolvimento
- `npm run build` · checa os tipos (`vue-tsc`) e gera `dist/`
- `npm run preview` · serve o `dist/`

## Publicar (Vercel)

1. Em `vercel.json`, troque `https://SEU-BACKEND.onrender.com` pela URL do back-end.
   O Vercel repassa `/api/*` para lá, então o navegador vê tudo no mesmo domínio.
2. No back-end, ponha a URL do Vercel em `FRONTEND_URL` (entra no `CSRF_TRUSTED_ORIGINS`).
3. No Google Cloud, adicione a URL do Vercel nas origens JavaScript autorizadas.

## Virar app Android (TWA)

O manifest e o service worker já saem no build. Com o site publicado:

```bash
npx @bubblewrap/cli init --manifest https://SEU-SITE/manifest.webmanifest
npx @bubblewrap/cli build
```

Depois cole a impressão digital SHA-256 da chave de assinatura em
`public/.well-known/assetlinks.json` (o pacote sugerido é `app.jogos.twa`) e publique de novo.

## Estrutura

```
src/
  styles/        tokens, reset, base, layout, formulários (cascade layers)
  components/    ui/ (botões, campos, ícones), layout/ (casca do app), auth/, rooms/
  views/         auth/ (entrar, criar conta, recuperar senha), rooms/ (salas, montar, jogo), avisos, perfil
  services/      cliente da API (cookies + CSRF + refresh automático)
  stores/        sessão
```

## Visual

"Súmula de quadra": papel creme, tinta azul-noite e o laranja da quadra; títulos em
Big Shoulders Display, texto em Hanken Grotesk, rótulos em JetBrains Mono. O código da
sala aparece como placar de plaquinhas. Fontes servidas pelo próprio app (`@fontsource`).
