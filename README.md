# Cuidado Pessoal

App de skincare e cuidado pessoal (rotina de manhã e noite, produtos com fotos, inventário, validade, lista de compras e perfis). Corre como app (PWA) num Cloudflare Worker e é a mesma página do artefacto no Claude.

## Onde está o código

- `app/index.html`: a página completa, igual ao artefacto do Claude.
- `app/pwa.js`: adaptador da app do ecrã inicial. Troca a base de dados do Claude pela API do Worker e esconde o coach de IA.
- `app/sw.js`: service worker (rede primeiro, cache sem rede).
- `app/worker.js`: modelo do Worker (API de sincronização no KV).
- `app/icons/`: ícones.
- `app/build.py`: junta tudo em `src/index.js`.

## Construir

```
python3 app/build.py
```

`src/index.js` vai no commit, porque o Workers Builds publica-o tal como está.

## Sincronização

Cada aparelho cria um código de 12 letras (em Perfis). Com o mesmo código, dois aparelhos veem os mesmos dados.

- `GET /api/sync/:code` devolve todos os documentos.
- `PUT /api/sync/:code/:id` guarda um documento. `DELETE` apaga-o.
- `POST /api/sync/:code/_bulk` com `{docs}` importa vários de uma vez.

No KV (binding `DATA`), só fica um hash do código.
