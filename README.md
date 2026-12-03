# Resolve Aí

Scaffolding TypeScript para o Hackathon da Pós Tech. As três slices compartilham a mesma API e o mesmo modelo de ocorrência.

```text
.
├── backend/
│   ├── src/
│   │   ├── features/
│   │   │   ├── identidade/   # Cadastro, login, perfil, User, seed e teste de referência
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

Os serviços acessam o MongoDB pela rede do Compose, em `mongodb://mongo:27017/resolve_ai`. Os volumes `mongo-data` e `uploads` persistem entre reinicializações. As alterações em `backend/src` e `frontend/src` são visíveis nos containers. Reconstrua as imagens após alterar dependências ou configurações do workspace.

### Acessar o banco

O Compose publica o MongoDB apenas em `127.0.0.1`, sem autenticação, para uso local. No MongoDB Compass, conecte em `mongodb://localhost:27017/?directConnection=true` e abra o banco `resolve_ai`. As contas ficam na coleção `users`, com a senha guardada apenas como hash bcrypt em `senhaHash`. Se a porta 27017 já estiver em uso na sua máquina, defina outra em `MONGO_PORT` no `.env` e ajuste a porta da conexão.

Para usar o shell do MongoDB sem instalar nada, rode `docker compose exec mongo mongosh resolve_ai`.

## Contratos e pontos de implementação

O [contrato OpenAPI](backend/src/shared/core/openapi.json) agrupa as operações por slice e descreve perfis, campos, exemplos, erros e transições de status. O Swagger UI serve esse contrato em tempo de execução. Os endpoints de negócio retornam `501` até receberem seus handlers. As autorizações descritas no OpenAPI devem ser aplicadas nesses handlers ou nos respectivos middlewares.

Use os schemas Zod de cada slice para validar as entradas. Na abertura, o parser multipart entrega a imagem separadamente dos campos de texto. Guarde a referência interna da imagem no modelo e devolva ao cliente a URL de acesso autorizada.

Na transição de status, use o status anterior como condição da atualização e grave o novo status e o item de histórico na mesma operação MongoDB. Para `RESOLVIDA`, inclua a solução nessa atualização. Use o usuário autenticado e o horário do servidor para preencher o histórico.

## Provisionar um gestor

Preencha `SEED_GESTOR_NOME`, `SEED_GESTOR_EMAIL` e `SEED_GESTOR_SENHA` em `.env`. Com o MongoDB em execução, rode o comando na raiz. O seed usa bcrypt e preserva uma conta existente com o mesmo e-mail.

```sh
docker compose run --rm --no-deps --env-from-file .env backend npm run seed:gestor
```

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
