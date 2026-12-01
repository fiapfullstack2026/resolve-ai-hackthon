# Resolve Aí — Enunciado do Hackathon

Fonte acadêmica: *POSTECH - Hackathon - FSDT - Fase 5.pdf*, pp. 2–5. Esta referência resume os requisitos do texto e dos fluxogramas.

## Contexto e objetivo (pp. 2–3)

Desenvolver o MVP full stack de uma plataforma para registrar, priorizar, acompanhar e resolver ocorrências em condomínios, empresas, bairros e outras organizações. O projeto vai da descoberta do domínio à publicação na nuvem.

O PDF cita iluminação, equipamentos quebrados, acessibilidade, limpeza, vazamentos, segurança e manutenção como exemplos de ocorrências. O grupo pode definir outras categorias.

## Entregas do MVP (p. 3)

- Arquitetura de software.
- Backend e APIs.
- Banco de dados.
- Frontend.
- Testes.
- Docker.
- Deploy em cloud.
- Documentação.

## Perfis e funcionalidades (pp. 3–4)

### Solicitante

- Criar uma conta e se autenticar.
- Registrar uma ocorrência com título, descrição, categoria, localização e imagem.
- Acompanhar o andamento e consultar o histórico.
- Adicionar comentários.
- Avaliar a resolução.

### Gestor

- Visualizar todas as ocorrências e filtrar por categoria, status e prioridade.
- Alterar a prioridade e atribuir um responsável.
- Atualizar o status, adicionar comentários e registrar a solução aplicada.
- Visualizar indicadores em um dashboard.

## Ciclo de vida da ocorrência (pp. 3–5)

O MVP deve ter pelo menos os estados **Aberta**, **Em análise**, **Em atendimento**, **Resolvida** e **Cancelada**. No fluxo principal, a ocorrência vai de **Aberta → Em análise → Em atendimento → Resolvida**. Depois da resolução, o solicitante pode avaliá-la.

O diagrama resumido da p. 3 mostra saídas para **Cancelada** de **Em análise** e **Em atendimento**. O fluxograma detalhado da p. 5 inclui também a saída de **Aberta** para **Cancelada**, como prevê o [OpenAPI](../backend/src/shared/core/openapi.json).

### Histórico de alterações (p. 5)

Toda mudança de status deve gerar um registro auditável com:

- Status anterior.
- Novo status.
- Data e horário.
- Usuário responsável.
- Observação da alteração.

## Referências de implementação

- Consulte o [OpenAPI](../backend/src/shared/core/openapi.json) para rotas, campos, permissões e transições implementadas no projeto.
- Consulte a [issue correspondente](https://github.com/fiapfullstack2026/resolve-ai-hackthon/issues) para o escopo, a sequência e os critérios de aceite da tarefa.
- Consulte as [telas e componentes do Resolve Aí](https://www.figma.com/design/TMR10PuLV3aag7zr81cTy4/Resolve-A%C3%AD-%E2%80%94-Telas-e-componentes) para a referência visual e o [AGENTS.md](../AGENTS.md) para as convenções do repositório.
