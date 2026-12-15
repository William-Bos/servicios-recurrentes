# Planejamento (pt-BR, para o William)

## Contexto
Vaga Workana (12/12/2026, em espanhol): "Desarrollo de plataforma software para contratacion de servicios recurrentes en empresas". Orçamento médio dos concorrentes: R$ 216. William quer mandar link de demo junto com a proposta (~R$ 150).

## Decisões
- Demo só front (HTML/CSS/JS sem build, localStorage), em espanhol, mesmo padrão da Central Gestão. Empresas fictícias, nunca citar empregador atual.
- Moeda das telas: USD (cliente hispânico). Proposta em BRL na Workana.
- Nome fictício da plataforma: "Ciclo".
- Regras implementadas de verdade (não é só tela): aprovação em etapas por umbral, geração de ordens por frequência, conformidade automática, faturas, pagamentos, pontuação de fornecedores, escopo de dados por perfil e organização.

## Próximos passos (se o cliente fechar)
- Backend real (FastAPI ou Spring + Postgres) com multi-tenant por `organizacion_id`, autenticação/roles, API REST documentada (OpenAPI), webhooks assinados, integração com gateway de pagamento e ERP do cliente.

## Histórico
- 12/12/2026: v1 da demo (painel, sucursais, fornecedores, contratos, aprovações, ordens, faturas, relatórios, API/integrações, configuração, 4 perfis).

- 15/12/2026: README virou vitrine para clientes; a parte técnica (comandos, variáveis, estrutura, deploy) foi para `docs/TECNICO.md`.
