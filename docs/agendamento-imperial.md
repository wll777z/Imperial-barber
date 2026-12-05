# Agenda e painel da Imperial Barber

A página pública do aplicativo Next.js já abre o fluxo de reserva. Use também a rota independente `/agendar` como destino do botão do site editorial. O formulário consulta e confirma a reserva no mesmo domínio do aplicativo Next.js. O site editorial pode continuar oferecendo contato pelo Instagram.

## Estrutura

| Caminho | Função |
| --- | --- |
| `src/app/agendar/` | Entrada direta para agendar, inclusive a partir de outro site |
| `src/features/booking/` | Seleção múltipla, profissional, calendário, dados, recibo, WhatsApp e arquivo de calendário |
| `src/app/api/slots/`, `src/app/api/bookings/` | Disponibilidade e confirmação validadas no servidor |
| `src/app/admin/`, `src/features/admin/` | Login, visão geral, agenda semanal e diária, profissionais, serviços, horários e bloqueios |
| `supabase/migrations/009_combined_appointments.sql` | Soma real de duração e preço, histórico da composição, observações, reserva idempotente e consultas de gestão |

## Integração e ativação

1. Configure `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` e `SUPABASE_SERVICE_ROLE_KEY` como variáveis de ambiente do servidor Next.js. A chave de serviço deve ficar restrita ao servidor. Veja [publicação e operação](deployment.md).
2. Aplique todas as migrações em ordem em um Supabase novo. Em um banco já migrado até a versão 008, aplique a 009. Verifique a migração em homologação antes da produção.
3. Crie o usuário no Supabase Auth e conceda acesso pelo registro em `admin_users`, conforme a documentação de operação. Publique o Next.js em um host com runtime Node.
4. Em `/admin`, cadastre os serviços, vincule os profissionais e configure as jornadas, pausas e bloqueios. Cadastre o número comercial do WhatsApp com DDI e DDD e ative a agenda em **Configurações**.
5. Aponte o botão do site editorial para `https://SEU-DOMINIO/agendar`. Clientes recebem o código e o link privado somente após a confirmação. O botão de WhatsApp abre uma mensagem preenchida quando o número comercial está cadastrado.
6. Em **Conteúdo do site**, troque a imagem do logo para atualizar o cabeçalho do assistente e a barra lateral do painel. O componente `src/components/site/brand.tsx` usa a marca oficial por padrão e renderiza o símbolo vetorial em `public/images/imperial-symbol.svg` quando o campo está vazio.

A previsão de faturamento soma reservas confirmadas e atendimentos concluídos. Os períodos usam o horário de Brasília e a semana civil começa na segunda-feira. As reservas combinadas guardam os nomes, os preços e as durações vigentes na criação. O intervalo completo é reservado para um profissional habilitado em todos os serviços.

## Conferência

- `npm test` valida contrato e funções locais.
- `npm run test:integration` verifica concorrência, antecedência, bloqueios, duração combinada, repetição de uma solicitação e privilégios de banco em PostgreSQL isolado.
- `npm run test:e2e` verifica navegação e proteção do painel no navegador.
- `npm run test:e2e:live` usa um Supabase local preparado, conforme o README.
- `npm run build` verifica TypeScript e gera o build de produção.
