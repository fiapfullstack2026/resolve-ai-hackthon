# Resolve Aí

Scaffolding TypeScript para o Hackathon da Pós Tech. As três slices compartilham a mesma API e o mesmo modelo de ocorrência.

```text
.
├── backend/
│   ├── src/
│   │   ├── features/
│   │   │   ├── identidade/   # Cadastro, login, perfil, condomínios, User, seeds e teste de referência
│   │   │   ├── solicitante/  # Abertura, consulta, comentários e avaliação
│   │   │   └── gestor/       # Filtros, prioridade, responsável, status e dashboard
│   │   └── shared/
│   │       ├── core/         # Ambiente, OpenAPI e infraestrutura HTTP
│   │       └── ocorrencias/  # Modelo e contratos usados pelas duas slices
│   └── vitest.config.ts
├── frontend/
│   └── src/
│       ├── features/
│       │   ├── identidade/
│       │   ├── solicitante/
│       │   └── gestor/
│       └── shared/core/      # Composição das rotas React
├── docker-compose.yml
└── .env.example
```

## Desenvolvimento local

Com Docker Compose, copie a configuração de desenvolvimento e suba os serviços.

```sh
cp .env.example .env
docker compose up --build --wait
```

| Serviço | URL padrão |
| --- | --- |
| Frontend | http://localhost:5173 |
| Health check da API | http://localhost:3000/health |
| Swagger UI | http://localhost:3000/docs/ |
| OpenAPI JSON | http://localhost:3000/openapi.json |
| MongoDB | mongodb://localhost:27017/?directConnection=true |
| Caixa de e-mail de desenvolvimento (Mailpit) | http://localhost:8025 |

Os serviços acessam o MongoDB pela rede do Compose, em `mongodb://mongo:27017/resolve_ai`. Os volumes `mongo-data` (banco) e `uploads` (imagens, em `UPLOAD_DIR`) persistem entre reinicializações. As alterações em `backend/src` e `frontend/src` são visíveis nos containers. Reconstrua as imagens após alterar dependências ou configurações do workspace.

O `--wait` espera os quatro serviços ficarem saudáveis: o MongoDB responde ao ping, o Mailpit responde, a API responde `200` em `/health` (que exige a conexão com o banco) e o frontend responde na própria porta. A API só inicia depois que o MongoDB e o Mailpit estão saudáveis.

### Configuração

| Variável | Padrão | Uso |
| --- | --- | --- |
| `FRONTEND_PORT`, `BACKEND_PORT`, `MONGO_PORT` | 5173, 3000, 27017 | Portas publicadas em `127.0.0.1`. |
| `MONGODB_URI` | `mongodb://mongo:27017/resolve_ai` | Conexão da API com o banco. |
| `JWT_SECRET` | veja `.env.example` | Obrigatória, com pelo menos 32 caracteres. Troque fora do desenvolvimento local. |
| `JWT_EXPIRES_IN` | `1h` | Duração da sessão. |
| `UPLOAD_DIR` | `/app/uploads` | Pasta das imagens, montada no volume `uploads`. |
| `CORS_ORIGIN`, `VITE_API_BASE_URL` | derivados das portas | Descomente no `.env` só para usar outro host. |
| `LIMITE_JANELA_MINUTOS` | 15 | Janela do [limite de tentativas](#limite-de-tentativas-de-login-e-cadastro). |
| `LIMITE_LOGIN_POR_EMAIL`, `LIMITE_LOGIN_POR_IP` | 5, 20 | Falhas de login permitidas na janela. |
| `LIMITE_CADASTRO_POR_IP`, `LIMITE_CONVITE_INVALIDO_POR_IP` | 20, 5 | Cadastros e cadastros com convite inválido permitidos na janela. |
| `TRUST_PROXY` | `false` | `false` ou o número de proxies confiáveis à frente da API. |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE` | `mailpit`, 1025, `false` | Servidor SMTP da [recuperação de senha](#recuperação-de-senha). `SMTP_HOST` é obrigatório fora do Compose. |
| `SMTP_USER`, `SMTP_PASSWORD` | vazios | Credenciais do SMTP. Informe as duas ou nenhuma. |
| `EMAIL_REMETENTE` | `Resolve Aí <no-reply@resolve-ai.local>` | Remetente dos e-mails. Obrigatório fora do Compose. |
| `APP_URL_BASE` | `http://localhost:<FRONTEND_PORT>` | URL do frontend usada no link do e-mail. Obrigatória fora do Compose; em produção, só HTTPS. |
| `REDEFINICAO_SENHA_VALIDADE_MINUTOS` | 30 | Validade do link de redefinição (5 a 1440). |
| `LIMITE_RECUPERACAO_POR_EMAIL`, `LIMITE_RECUPERACAO_POR_IP`, `LIMITE_REDEFINICAO_POR_IP` | 3, 10, 10 | Limites da recuperação de senha na janela. |
| `MAIL_UI_PORT` | 8025 | Porta do Mailpit em `127.0.0.1`. |

Para mudar as portas, altere apenas `FRONTEND_PORT`, `BACKEND_PORT` e `MONGO_PORT`: o CORS da API e a URL da API no frontend acompanham. Como o `.env` é só uma cópia do `.env.example`, quem já criou o `.env` antes dessa mudança deve remover as linhas `CORS_ORIGIN` e `VITE_API_BASE_URL` se alterar as portas.

### Validar o ambiente

```sh
docker compose --env-file .env.example config --quiet   # valida o Compose
docker compose up --build --wait                        # sobe e espera a saúde dos serviços
curl http://localhost:3000/health                       # {"status":"ok"}
curl -I http://localhost:3000/docs/                     # Swagger UI, 200
curl -I http://localhost:5173/                          # frontend, 200
```

Para conferir a persistência, crie uma conta pela tela de cadastro (ou `POST /api/v1/auth/cadastro`) e um arquivo no volume de uploads, depois reinicie:

```sh
docker compose exec backend sh -c 'echo teste > "$UPLOAD_DIR/teste.txt"'
docker compose restart                                  # ou: docker compose down && docker compose up --wait
docker compose exec backend sh -c 'cat "$UPLOAD_DIR/teste.txt"'   # teste
```

O login com a conta criada continua funcionando e o arquivo continua lá. `docker compose down` mantém os volumes; `docker compose down -v` apaga o banco e os uploads.

Para testar sem afetar o seu ambiente, use outro nome de projeto, outras portas e volumes próprios, e remova tudo no final:

```sh
docker compose -p resolve-ai-smoke --env-file meu-teste.env up --build --wait -d
docker compose -p resolve-ai-smoke --env-file meu-teste.env down -v
```

### Acessar o banco

O Compose publica o MongoDB apenas em `127.0.0.1`, sem autenticação, para uso local. No MongoDB Compass, conecte em `mongodb://localhost:27017/?directConnection=true` e abra o banco `resolve_ai`. As contas ficam na coleção `users`, com a senha guardada apenas como hash bcrypt em `senhaHash`. Se a porta 27017 já estiver em uso na sua máquina, defina outra em `MONGO_PORT` no `.env` e ajuste a porta da conexão.

Para usar o shell do MongoDB sem instalar nada, rode `docker compose exec mongo mongosh resolve_ai`.

## Contratos e pontos de implementação

O [contrato OpenAPI](backend/src/shared/core/openapi.json) agrupa as operações por slice e descreve perfis, campos, exemplos, erros e transições de status. O Swagger UI serve esse contrato em tempo de execução. Os endpoints de negócio retornam `501` até receberem seus handlers. As autorizações descritas no OpenAPI devem ser aplicadas nesses handlers ou nos respectivos middlewares.

Use os schemas Zod de cada slice para validar as entradas. Na abertura, o parser multipart entrega a imagem separadamente dos campos de texto. Guarde a referência interna da imagem no modelo e devolva ao cliente a URL de acesso autorizada.

Na transição de status, use o status anterior como condição da atualização e grave o novo status e o item de histórico na mesma operação MongoDB. Para `RESOLVIDA`, inclua a solução nessa atualização. Use o usuário autenticado e o horário do servidor para preencher o histórico.

## Limite de tentativas de login e cadastro

`POST /auth/login` e `POST /auth/cadastro` têm limite de tentativas por janela de tempo, aplicado no servidor antes da consulta ao banco e do bcrypt. Ao passar do limite, a API responde `429` com `{codigo: "LIMITE_EXCEDIDO", mensagem}` e o cabeçalho `Retry-After` (segundos). O frontend mostra o tempo de espera e desabilita o envio até lá.

| Contagem | Chave | Padrão | O que conta |
| --- | --- | --- | --- |
| Login por e-mail | e-mail normalizado | 5 | Falhas, mesmo quando a conta não existe. Login correto zera. |
| Login por IP | IP do cliente | 20 | Falhas. Login correto devolve a tentativa. |
| Cadastro por IP | IP do cliente | 20 | Toda tentativa com entrada válida. |
| Convite inválido por IP | IP do cliente | 5 | Cadastros com convite inexistente ou revogado. Convite válido (inclusive com e-mail repetido) devolve a tentativa. |

Pontos de atenção:

- **Sem enumeração de contas.** O e-mail é contado exista a conta ou não, e o bloqueio é igual nos dois casos. Entradas inválidas (400 de formato) não contam.
- **Bloqueio temporário.** Não há bloqueio permanente: a janela começa na primeira falha e vale por `LIMITE_JANELA_MINUTOS`. Quem esqueceu a senha espera e tenta de novo. Alguém pode gastar a cota de um e-mail de propósito e atrasar o acesso daquela conta pela duração da janela; quem fica sem acesso usa a [recuperação de senha](#recuperação-de-senha).
- **Contagem em memória.** O contador vive na API e some ao reiniciá-la. Com várias instâncias, cada uma conta separado e o limite efetivo é multiplicado pelo número de instâncias. Para mais de uma instância, troque a implementação de `Limitador` (`backend/src/shared/core/limite-tentativas.ts`) por um armazenamento compartilhado, como Redis.
- **IP do cliente e `TRUST_PROXY`.** Com `false`, vale o IP da conexão e `X-Forwarded-For` é ignorado (não dá para forjar o IP). Atrás de um proxy ou balanceador, defina `TRUST_PROXY` com o número de proxies confiáveis, por exemplo `1`. Com o valor errado, todos os clientes aparecem com o mesmo IP (bloqueio em massa) ou o IP pode ser forjado. No Compose de desenvolvimento o frontend chama a API direto, então o padrão `false` está correto.
- **Limpar os contadores em desenvolvimento:** reinicie a API (`docker compose restart backend`).
- Rotas autenticadas e `/health` não têm esse limite.

## Recuperação de senha

Quem esquece a senha pede um link por e-mail, na tela **Esqueci minha senha** (`/esqueci-senha`) do login. Vale para solicitantes e gestores e não altera os vínculos com condomínios.

1. `POST /auth/esqueci-senha` `{email}` responde sempre `202`, igual para e-mail cadastrado e não cadastrado. A resposta sai antes da consulta ao banco e do envio, então nem o tempo de resposta revela se a conta existe. Se a conta existir, o e-mail com o link é enviado em seguida.
2. O link é `APP_URL_BASE/redefinir-senha#token=<token>`. O token vai no fragmento, que o navegador não envia ao servidor nem no `Referer`, e a base vem da configuração, nunca dos cabeçalhos da requisição. A tela lê o token e o remove da barra de endereço.
3. `POST /auth/redefinir-senha` `{token, senha}` responde `204`. Token inexistente, expirado ou já usado dá o mesmo `400` genérico das demais entradas inválidas. A senha segue a regra do cadastro (8 caracteres a 72 bytes).

Garantias:

- **Token aleatório de uso único.** 32 bytes aleatórios (256 bits) em base64url. O banco guarda só o hash SHA-256, com validade (30 minutos por padrão) e índice TTL. O consumo é atômico: duas requisições com o mesmo token não trocam a senha duas vezes.
- **Um link por vez.** Um novo pedido invalida o anterior, e trocar a senha apaga os links pendentes.
- **Sessões antigas caem.** Ao trocar a senha, a API grava `senhaAlteradaEm`. Os tokens de sessão emitidos antes dela retornam `401` e o usuário precisa entrar de novo; um login feito logo após a troca vale. O `iat` tem precisão de segundos, então a comparação é feita em segundos.
- **Limite de tentativas** (mesma janela da seção anterior): pedidos por e-mail (existente ou não) e por IP, e tentativas de redefinir por IP. Passou do limite, `429` com `Retry-After`.
- **Nada sensível em log.** Falhas de envio registram só uma mensagem fixa, sem e-mail nem token. Se o bcrypt ou a gravação falharem depois de o token ser consumido, o usuário pede um novo link.

### Ver os e-mails em desenvolvimento

No Compose, a API envia para o **Mailpit**, uma caixa de entrada local que não envia nada de verdade. Abra http://localhost:8025, peça a redefinição na tela de login e abra a mensagem. Para trocar a porta, use `MAIL_UI_PORT`.

### Usar um SMTP real

Defina `SMTP_HOST`, `SMTP_PORT`, `EMAIL_REMETENTE` e `APP_URL_BASE` e, se o servidor exigir login, `SMTP_USER` e `SMTP_PASSWORD` juntos. Com credenciais, a API exige TLS (STARTTLS, ou TLS direto com `SMTP_SECURE=true` na porta 465), para a senha do SMTP nunca trafegar em texto puro. Fora do desenvolvimento, `APP_URL_BASE` precisa ser HTTPS quando `NODE_ENV=production`. Em contas Gmail use uma **senha de app**, não a senha da conta, e guarde as credenciais no `.env` (que não vai para o Git) ou no cofre de segredos do ambiente, nunca no código nem no `.env.example`. O Gmail limita o envio diário e pode classificar as mensagens como spam: serve para o MVP e a demonstração, não para produção.

### Limites conhecidos

- O contador de tentativas é em memória, como o da seção anterior.
- O envio é feito fora da resposta e sem fila: se o SMTP estiver fora do ar, o pedido responde `202` e o e-mail se perde (a falha vai para o log). O usuário pede de novo.
- Não há verificação do e-mail no cadastro: o link só prova que quem o abriu controla a caixa de entrada daquele endereço.

## Condomínios, convites e gestores

Cada **solicitante** pertence a exatamente 1 condomínio e cada **gestor** a 1 ou mais; um condomínio pode ter vários gestores. Condomínios, convites e gestores são provisionados **só por seed** (acesso administrativo): nenhuma rota da API cria condomínio nem altera vínculos, e nenhuma rota pública lista condomínios.

O solicitante entra com um **código de convite** do condomínio. O servidor resolve o condomínio pelo código; o cliente nunca informa o condomínio. Convite inválido, inexistente ou revogado retorna o mesmo `400` genérico dos demais erros de entrada.

### 1. Criar o condomínio e o convite

Preencha `SEED_CONDOMINIO_NOME` em `.env` e rode:

```sh
docker compose run --rm --no-deps --env-from-file .env backend npm run seed:condominio
```

A saída mostra o **código de convite uma única vez**; guarde-o e entregue-o aos moradores. O banco guarda só o hash (SHA-256). O código tem 32 caracteres aleatórios (192 bits).

- Rodar de novo com o mesmo nome **preserva** o condomínio e não mostra o convite.
- Para trocar o convite (o anterior deixa de valer na hora), defina `SEED_CONDOMINIO_ROTACIONAR=true` e rode o comando outra vez.
- Cada condomínio tem um nome único (comparação exata, sem diferenciar espaços nas pontas).

### 2. Criar o gestor e vinculá-lo a condomínios

Preencha as variáveis de `.env` e rode:

| Variável | Regra |
| --- | --- |
| `MONGODB_URI` | URI do MongoDB (`mongodb://` ou `mongodb+srv://`). |
| `SEED_GESTOR_NOME` | Nome do gestor, não vazio. |
| `SEED_GESTOR_EMAIL` | E-mail válido. É normalizado (minúsculas, sem espaços nas pontas). |
| `SEED_GESTOR_SENHA` | De 8 caracteres a 72 bytes. Grava só o hash bcrypt (custo 12). |
| `SEED_GESTOR_CONDOMINIOS` | Nomes de condomínios **já criados**, separados por vírgula (ao menos um). Ex.: `Aurora, Bela Vista`. |

```sh
docker compose run --rm --no-deps --env-from-file .env backend npm run seed:gestor
```

Sem Docker, exporte as variáveis e rode `npm run seed:condominio` e `npm run seed:gestor` na raiz.

O seed nunca altera nome, senha ou perfil de uma conta existente nem remove vínculos. Com o e-mail de um gestor que já existe, ele apenas **acrescenta** os condomínios informados. Para ter vários gestores num condomínio, rode o comando com e-mails diferentes. A saída informa o resultado:

- `Conta GESTOR criada.` (código de saída 0);
- `Já existe uma conta GESTOR para esse e-mail. Conta preservada; condomínios acrescentados.` (0);
- `Já existe uma conta GESTOR para esse e-mail. Conta preservada.` (0): nada mudou;
- `Esse e-mail já pertence a uma conta que não é GESTOR...` (1): uma conta de solicitante com o mesmo e-mail **não** é promovida; use outro e-mail;
- `Condomínio não encontrado: ...` (1): crie antes com `seed:condominio`;
- `Confira MONGODB_URI e as variáveis SEED_GESTOR_*...` (1): alguma variável está ausente ou inválida.

A senha nunca é impressa. Para trocar a senha do gestor, altere a conta diretamente no banco; o seed não sobrescreve contas.

### Autorização por condomínio nas rotas

Autentique com `autenticado` e filtre toda consulta de ocorrência pelos condomínios do usuário da sessão, nunca por parâmetro do cliente:

```ts
import { condominiosPermitidos } from '../../shared/core/auth.js';

Ocorrencia.find({ condominioId: { $in: condominiosPermitidos(request.usuario!) } });
```

`condominiosPermitidos` devolve o condomínio do solicitante ou os vinculados ao gestor. Sem vínculo, devolve lista vazia (a consulta não encontra nada). Ao gravar uma ocorrência, use o condomínio do solicitante a partir da sessão. Fora do vínculo, responda `404` onde o OpenAPI prevê, para não revelar a existência do recurso.

### Contas anteriores a esta mudança

Antes, o solicitante guardava o condomínio como texto livre. Contas criadas assim ficam **sem vínculo** e não enxergarão nenhum dado de condomínio. No ambiente de desenvolvimento, recrie o banco (`docker compose down -v`) e cadastre de novo com um convite. Em dados reais, seria preciso uma migração que associe cada conta ao condomínio correto.

## Verificação

Use Node.js 24 na raiz do monorepo. `npm install` gera o lockfile na primeira instalação. Com o lockfile, use `npm ci`.

```sh
npm install
npm run typecheck
npm run build
npm test
npm run test:coverage
docker compose --env-file .env.example config --quiet
```

Use `npm run test:watch` durante o desenvolvimento. Coloque os testes unitários junto ao código da slice, com sufixo `.spec.ts` ou `.test.ts`. O [teste de identidade](backend/src/features/identidade/user.repository.spec.ts) substitui o model Mongoose por um mock e roda sem MongoDB.

`npm test` roda as suítes unitárias do backend e do frontend. No frontend, o Vitest usa jsdom e Testing Library; use o sufixo `.spec.tsx` para componentes. O [teste da tela de cadastro](frontend/src/features/identidade/cadastro-page.spec.tsx) substitui a chamada à API por um mock. Para acompanhar só o frontend, rode `npm run test:watch --workspace frontend`.

### Testes de integração

A suíte em `backend/test/integration` exercita a API Express por HTTP e a persistência Mongoose com MongoDB real. Execute na raiz com um MongoDB de teste disponível, por exemplo em um container separado.

```sh
docker run --rm -d --name resolve-ai-test-mongo -p 127.0.0.1:27018:27017 mongo:8.2
docker exec resolve-ai-test-mongo mongosh --quiet --eval 'db.adminCommand({ ping: 1 })'
npm run test:integration
docker stop resolve-ai-test-mongo
```

O ping deve retornar `ok: 1` antes de iniciar os testes. A suíte usa `mongodb://127.0.0.1:27018` por padrão. Para usar outro servidor de teste, defina `MONGODB_TEST_URI`. Cada conexão cria seu próprio nome de banco temporário e a suíte descarta esse banco ao terminar. `npm test` e `npm run test:coverage` executam a suíte unitária.
