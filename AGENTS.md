# AGENTS.md — Resolve Aí

Instruções para pessoas e assistentes de IA que trabalham neste monorepo TypeScript.

## Antes de editar

- Consulte o [enunciado do Hackathon](docs/enunciado-hackathon.md) para entender os requisitos do MVP, os perfis e o fluxo de ocorrências.
- Leia a issue, os critérios de aceite e as dependências. Confira o exemplo mais próximo no código e mantenha o PR no escopo da tarefa.
- Organize código de produto em `backend/src/features/<área>` e `frontend/src/features/<área>`. As áreas são `identidade`, `solicitante` e `gestor`. Use `shared` para código com mais de um consumidor. Reaproveite tipos, schemas e funções antes de criar equivalentes.
- Para avançar em paralelo, use dados simulados com o formato do OpenAPI enquanto a API estiver em desenvolvimento. Valide depois o fluxo com a API real.
- Preserve os nomes do domínio usados pelo projeto, como `ocorrencia`, `solicitante` e `GESTOR`, e siga a nomenclatura e a formatação dos arquivos vizinhos.

## Backend

- Use o [OpenAPI](backend/src/shared/core/openapi.json) para rotas, campos, respostas, erros e permissões. Se a issue exigir mudar o contrato, alinhe com quem consome a API e atualize o OpenAPI, os consumidores e os testes no mesmo PR.
- Mantenha a declaração de rotas nos roteadores Express da área e reaproveite os schemas Zod existentes para validar entradas. Use o modelo compartilhado de ocorrências para os fluxos de solicitante e gestor. Siga o [repositório de usuário](backend/src/features/identidade/user.repository.ts) como exemplo de consulta com Mongoose.
- Aplique autenticação e autorização no servidor. Use a sessão para identificar o usuário e valide o perfil e a titularidade da ocorrência conforme o contrato. Reaproveite os middlewares compartilhados assim que estiverem disponíveis.
- Ao mudar o status, condicione a atualização ao status anterior. Grave novo status, histórico e solução quando aplicável na mesma operação MongoDB. Use o usuário autenticado e o horário do servidor no histórico.
- Para imagens, persista a referência interna e entaregue ao cliente a URL de acesso autorizada. Mantenha credenciais e tokens fora do código, dos logs e dos dados de teste versionados.

## Frontend

- Use as telas e componentes do [Figma do Resolve Aí](https://www.figma.com/design/wfB2kgMYlLsFwKg3fSguFG/Resolve-A%C3%AD-%E2%80%94-Telas-e-componentes?m=auto&t=cGbty53AYES1l3ZQ-6) como referência visual. Siga o layout, a tipografia, as cores, o espaçamento e as variantes documentadas. Se faltar um estado ou interação no Figma, leve a proposta ao PR para revisão.
- Procure componentes existentes antes de criar botões, campos, cartões ou outros controles. Mantenha componentes específicos na própria funcionalidade e compartilhe os usados em mais de uma área. Use Tailwind e reaproveite os estilos existentes.
- Use React Router e a [composição de rotas existente](frontend/src/shared/core/app.tsx). Para novos formulários, siga os exemplos do projeto quando disponíveis e use React Hook Form e Zod quando houver validação estruturada.
- Para fluxos com API, trate carregamento, erro e estado vazio quando aplicáveis. Mostre o resultado de envios, associe rótulos e mensagens de validação aos campos e mantenha as ações acessíveis pelo teclado. As permissões do frontend orientam a navegação e a interface. A API decide se a operação é autorizada.

## Verificação e revisão

- Use Node.js 24 e execute na raiz `npm run typecheck`, `npm run build` e `npm test` para mudanças de código. Siga o [README](README.md#verificação) para instalar dependências e configurar os serviços.
- Para regras de negócio alteradas, use Vitest e mantenha os testes unitários junto ao código, com sufixo `.spec.ts` ou `.test.ts`. Use o [teste de identidade](backend/src/features/identidade/user.repository.spec.ts) como referência para testar sem MongoDB.
- Para mudanças em autorização, endpoints ou persistência, cubra o comportamento por HTTP e MongoDB em `backend/test/integration` e rode `npm run test:integration` com um banco de teste. Para mudanças de interface, exercite os fluxos e estados afetados no navegador.
- No PR, vincule a issue e registre as checagens executadas e as que ficaram pendentes. Inclua uma captura quando houver mudança visual. Se alterar um contrato, middleware ou componente compartilhado, peça revisão de um dev que use aquela parte.
