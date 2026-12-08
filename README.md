# AgendaSaúde

App web progressivo (PWA) para **agendar consultas**, **fazer teleconsultas por vídeo**, **acompanhar o histórico de saúde** e **exercer os direitos do titular (LGPD)**, com foco em **acessibilidade** e **proteção de dados**.

> Trabalho de Conclusão de Curso (TCC) — Técnico em Desenvolvimento de Sistemas, SENAI-SP (Sorocaba).
> Squad **Bando de Loucos**.

🔗 **Demo:** https://agenda-saude-eta.vercel.app

---

## Sumário

- [Telas](#telas)
- [Funcionalidades](#funcionalidades)
- [Fluxo do app](#fluxo-do-app)
- [Teleconsulta (videochamada)](#teleconsulta-videochamada)
- [Tecnologias](#tecnologias)
- [Estrutura do projeto](#estrutura-do-projeto)
- [Como rodar localmente](#como-rodar-localmente)
- [Banco de dados](#banco-de-dados)
- [Deploy na Vercel](#deploy-na-vercel)
- [Segurança e LGPD](#segurança-e-lgpd)
- [Acessibilidade](#acessibilidade)
- [Problemas comuns](#problemas-comuns)
- [Roadmap](#roadmap)
- [Equipe](#equipe)

---

## Telas

> As quatro primeiras imagens mostram o **layout de interface** (protótipo, com dados de exemplo). As demais mostram o app em funcionamento.

### Início
Saudação personalizada, banner para agendar, acesso rápido (marcar consulta e meus exames) e próximo atendimento.

![Tela Início](docs/screenshots/inicio.png)

### Agenda
Escolha do tipo de atendimento (consulta médica ou exames), da especialidade, do dia e do horário. Consultas mostram o médico; exames mostram a unidade.

![Tela Agenda](docs/screenshots/agenda.png)

### Histórico de saúde
Linha do tempo de atendimentos e registros manuais (vacinas, exames), agrupada por mês, visível apenas para o próprio usuário.

![Tela Histórico](docs/screenshots/historico.png)

### Perfil
Dados pessoais, segurança (trocar senha), privacidade e LGPD, e exclusão de conta.

![Tela Perfil](docs/screenshots/perfil.png)

### Login e termo de consentimento

<!-- Adicione os prints e remova os comentários:
![Login](docs/screenshots/login.png)
![Termo de consentimento v1.1](docs/screenshots/termo.png)
-->

### Agendamento e cancelamento

<!--
![Horários disponíveis](docs/screenshots/agendamento-horarios.png)
![Atendimento marcado](docs/screenshots/agendamento-confirmado.png)
![Cancelar atendimento](docs/screenshots/agendamento-cancelar.png)
-->

### Teleconsulta e painel do médico

<!--
![Botão Entrar na consulta](docs/screenshots/teleconsulta-entrar.png)
![Sala de vídeo](docs/screenshots/teleconsulta-sala.png)
![Minha agenda (médico)](docs/screenshots/agenda-medico.png)
-->

### Direitos do titular (LGPD)

<!--
![Editar dados](docs/screenshots/perfil-editar.png)
![Privacidade e LGPD](docs/screenshots/perfil-lgpd.png)
![Excluir conta](docs/screenshots/perfil-excluir.png)
-->

---

## Funcionalidades

**Conta e acesso**

- ✅ Cadastro com nome, CPF, data de nascimento, telefone, e-mail e senha (máscara e validação dos dígitos verificadores do CPF; senha com no mínimo 8 caracteres)
- ✅ Login, recuperação de senha por e-mail e tela de nova senha
- ✅ Mensagem genérica no cadastro quando já existe conta (o app não consulta mais se o CPF existe)
- ✅ **Termo de consentimento LGPD v1.1**: o uso só é liberado após o aceite, registrado com versão e data/hora; quem recusa é desconectado

**Agendamento e histórico**

- ✅ Agendamento por especialidade, dia e horário, com bloqueio de horário duplicado e de conflito do próprio usuário
- ✅ Cancelamento de atendimentos futuros
- ✅ Histórico de atendimentos passados e registros manuais (vacinas, exames, consultas, outros), com filtros por tipo

**Teleconsulta**

- ✅ Consultas por videochamada dentro do app, com o médico do horário escolhido
- ✅ Entrada liberada de 10 min antes até 30 min depois do horário, validada no servidor
- ✅ Painel do médico ("Minha agenda"): só as consultas dos horários dele e o **nome** do paciente, nunca o histórico
- ✅ Ciclo da consulta: `confirmado` → `em_andamento` → `realizada` (ou `cancelado`)

**Perfil e direitos do titular (LGPD art. 18)**

- ✅ Editar nome, telefone e data de nascimento (CPF não é editável)
- ✅ Trocar senha
- ✅ Baixar meus dados (arquivo JSON)
- ✅ Revogar consentimento (o app exige novo aceite no próximo acesso)
- ✅ Excluir minha conta (apaga perfil, consentimentos, agendamentos e registros em cascata; contas de médico não podem se autoexcluir)

**PWA e acessibilidade**

- ✅ Instalável (manifest + service worker mínimo, sem cache de dados de saúde)
- ✅ Melhorias de acessibilidade (contraste, alvos de toque de 44 px, foco visível, `prefers-reduced-motion`) — veja [Acessibilidade](#acessibilidade)

**Planejadas**

- ⏳ Lembretes e notificações de consultas
- ⏳ Orientações preventivas por regras simples
- ⏳ Log de auditoria
- ⏳ Controle de tamanho de fonte e modo alto contraste
- ⏳ Integração com a RNDS, marcação completa de exames e notificações push

---

## Fluxo do app

```mermaid
flowchart TD
    A[Abre o app] --> B{Tem sessão?}
    B -- Não --> C[Auth: entrar / criar conta / recuperar senha]
    C --> B
    B -- Sim --> R{Veio do link de recuperação?}
    R -- Sim --> N[Criar nova senha] --> B
    R -- Não --> D{Médico ou termo v1.1 aceito?}
    D -- Não --> E[Termo de consentimento]
    E -- Aceita --> F[App]
    E -- Recusa --> G[Logout e aviso] --> C
    D -- Sim --> F
    F --> P[Paciente: Início · Agenda · Histórico · Perfil]
    F --> M[Médico: Agenda · Perfil]
```

---

## Teleconsulta (videochamada)

As **consultas** são online: o paciente marca um horário **de um médico** e entra na sala pelo próprio app. Os **exames** continuam presenciais, por unidade.

```mermaid
sequenceDiagram
    participant P as Paciente / Médico (app)
    participant F as Edge Function sala-video
    participant L as LiveKit Cloud
    P->>F: entrar na consulta (JWT + id do agendamento)
    F->>F: é o paciente ou o médico desta consulta? está na janela?
    F->>F: assina um token só para a sala desta consulta
    F-->>P: endereço do LiveKit + token
    P->>L: entra na videochamada com o token
```

- **Janela de entrada:** de 10 minutos antes até 30 minutos depois do horário (até 90 min se a consulta já estiver em andamento). A regra é aplicada **no servidor**; o app só a repete para mostrar o botão.
- **Papéis:** `paciente` (padrão) e `medico`. O papel não pode ser alterado pelo app, só por SQL. Médicos são cadastrados pela equipe.
- **Painel do médico:** ao entrar na sala, a consulta vira "em andamento"; o médico encerra e ela vira "realizada".
- **Privacidade:** só entra quem tem token, válido só para a sala daquela consulta. Sem gravação.

### Configuração da videochamada

1. Crie uma conta em [cloud.livekit.io](https://cloud.livekit.io) e um projeto.
2. Em *Settings → API keys*, copie a **URL** (`wss://…livekit.cloud`), a **API Key** e o **API Secret**. No Supabase, em **Edge Functions → Secrets**, crie `LIVEKIT_URL`, `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET`. **Nunca** coloque esses valores no front nem no repositório.
3. Rode [`supabase/sprint5_teleconsulta.sql`](supabase/sprint5_teleconsulta.sql) no SQL Editor.
4. Publique a função: `supabase functions deploy sala-video` (com `verify_jwt` ligado).
5. Cadastre os médicos (conta no Auth + `papel = 'medico'` em `profiles` + linha em `medicos`) e rode `select gerar_horarios(21);`.

---

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front-end | [React 18](https://react.dev) + [Vite 5](https://vitejs.dev) (PWA) |
| Ícones | [lucide-react](https://lucide.dev) |
| Back-end e banco | [Supabase](https://supabase.com) (Auth + PostgreSQL com Row Level Security e funções RPC) |
| Videochamada | [LiveKit](https://livekit.io) (`livekit-client` + `@livekit/components-react`) |
| Servidor da videochamada | Supabase Edge Function (`sala-video`, Deno) |
| Agendamento de tarefas | `pg_cron` (geração diária de horários) |
| Deploy | [Vercel](https://vercel.com) |

---

## Estrutura do projeto

```
AgendaSaude/
├── docs/screenshots/        # Imagens usadas neste README
├── public/                  # Ícones PWA, manifest.webmanifest, sw.js
├── supabase/
│   ├── schema.sql           # Sprint 1: perfis, consentimentos, RLS, trigger
│   ├── sprint2.sql          # Sprint 2: especialidades, unidades, horários, agendamentos, registros
│   ├── sprint5_teleconsulta.sql  # Sprint 5: médicos, papel, ciclo da teleconsulta
│   ├── sprint6_perfil.sql   # Sprint 6: direitos do titular (editar, revogar, excluir)
│   └── functions/           # Edge Function da sala de vídeo
├── src/
│   ├── main.jsx, App.jsx, Shell.jsx, supabase.js
│   ├── Auth.jsx, NovaSenha.jsx, Termo.jsx
│   ├── Inicio.jsx, Agenda.jsx, Historico.jsx, Perfil.jsx
│   ├── AgendaMedico.jsx, Teleconsulta.jsx, SalaLiveKit.jsx
│   ├── CartaoAtendimento.jsx, Logo.jsx
│   ├── agendamentos.js, datas.js
│   └── *.css                # styles, sprint2, brand, sprint5, perfil, a11y
├── index.html, vite.config.js, package.json, .env.example
```

---

## Como rodar localmente

**Pré-requisitos:** [Node.js](https://nodejs.org) 18 ou superior e uma conta gratuita no [Supabase](https://supabase.com).

### 1. Clone e instale

```bash
git clone https://github.com/guiconst/AgendaSaude.git
cd AgendaSaude
npm install
```

### 2. Configure o Supabase

1. Crie um projeto no Supabase.
2. No **SQL Editor**, execute **em ordem**: `schema.sql`, `sprint2.sql`, `sprint5_teleconsulta.sql` e `sprint6_perfil.sql` (pasta [`supabase/`](supabase/)).
3. Em **Authentication → Providers → Email**, desative **Confirm email** (assim o usuário entra direto após o cadastro).
4. Em **Authentication → URL Configuration**, ajuste o **Site URL** (local: `http://localhost:5173`; produção: a URL da Vercel).

### 3. Variáveis de ambiente

```bash
cp .env.example .env
```

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-public
```

> ⚠️ **Nunca suba o `.env` para o GitHub** e **nunca use a chave `service_role` no front-end**.

### 4. Rode

```bash
npm run dev
```

Acesse http://localhost:5173.

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento |
| `npm run build` | Gera a versão de produção em `dist/` |
| `npm run preview` | Serve localmente o build |

---

## Banco de dados

Oito tabelas próprias no esquema `public` (além de `auth.users`), todas com **RLS habilitada**:

| Tabela | Descrição |
| --- | --- |
| `profiles` | Nome, CPF (único), nascimento, telefone e `papel` (`paciente` ou `medico`). |
| `consentimentos` | Aceites do termo: usuário, versão, data/hora e `revogado_em`. |
| `especialidades` | Especialidades de consulta e tipos de exame. |
| `unidades` | Unidades de saúde (usadas nos exames). |
| `medicos` | Médicos: especialidade, CRM e situação. |
| `horarios` | Horários de consulta (com médico) ou exame (com unidade). |
| `agendamentos` | Ligação paciente–horário e ciclo de vida da consulta. |
| `registros_saude` | Vacinas, exames e outros registros manuais do usuário. |

**Funções RPC** usadas pelo app: `horarios_livres`, `agendar`, `cancelar_agendamento`, `meus_atendimentos`, `minha_agenda`, `encerrar_consulta`, `atualizar_perfil`, `revogar_consentimento`, `excluir_minha_conta`. `gerar_horarios` é interna (cron, diário às 6h UTC).

**Regras de integridade:** índice único parcial `agendamentos_horario_ativo_uq` (um agendamento ativo por horário), par `(medico_id, inicio)` único e `horarios_medico_ou_unidade` (todo horário tem médico ou unidade). O esquema segue a 3FN.

---

## Deploy na Vercel

1. Importe o repositório na [Vercel](https://vercel.com/new). O preset **Vite** é detectado (build `npm run build`, saída `dist`).
2. Em **Settings → Environment Variables**, cadastre `VITE_SUPABASE_URL` e `VITE_SUPABASE_ANON_KEY`.
3. Faça o deploy (ou **Redeploy**, se as variáveis foram criadas depois).

> As variáveis `VITE_*` são embutidas **no build**; ao alterá-las, faça um novo deploy.

---

## Segurança e LGPD

- Dados de saúde são **sensíveis** pela LGPD. O app exige **consentimento explícito** (termo v1.1) e registra versão e data/hora.
- **RLS** garante que um usuário nunca leia dados de outro. Não há policy de UPDATE/DELETE em `profiles`: toda alteração passa por RPC, então ninguém promove a si mesmo a médico.
- Criação e cancelamento de agendamentos só ocorrem por funções (RPC).
- O médico vê apenas o nome do paciente das consultas dos próprios horários.
- A chave de serviço e as credenciais do LiveKit ficam só no servidor (Secrets da Edge Function).
- O termo informa que a chamada **não é gravada** e que o serviço de vídeo pode processar a transmissão fora do Brasil, apenas durante a consulta.
- A chave `anon` do Supabase é pública por natureza; a proteção vem das políticas RLS.

**Pontos de atenção conhecidos:**

- A função `cpf_existe` ainda existe no banco e pode ser chamada sem login, permitindo descobrir se um CPF tem conta (caso de teste CT12). O app já não a usa; a correção prevista é revogar o acesso do `anon` ou limitar chamadas.
- Não há log de auditoria.
- O e-mail de redefinição de senha usa o modelo padrão do Supabase, em inglês.
- Faltam testes automatizados e o teste de usabilidade com usuários.

---

## Acessibilidade

Implementado: contraste de texto ≥ 4,5:1 e de bordas de campos ≥ 3:1, alvos de toque de 44 px, foco visível, `role="alert"` nas mensagens de erro, foco levado ao conteúdo ao trocar de aba, `autocomplete` nos campos e respeito a `prefers-reduced-motion`.

Ainda falta: controle de tamanho de fonte, modo de alto contraste e rótulos acessíveis em todos os ícones. Por isso **não se afirma conformidade com WCAG 2.1 AA**.

---

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| **Tela branca** no site publicado | Variáveis `VITE_SUPABASE_*` não cadastradas na Vercel | Cadastre e faça **Redeploy** |
| Tela branca local | Falta o `.env` | `cp .env.example .env` e preencha |
| `npm ci` falha com "lock file out of sync" | `package.json` e `package-lock.json` divergentes | `npm install` e commit dos dois |
| Cadastro pede confirmação de e-mail | **Confirm email** ativado | Desative em Authentication → Providers → Email |
| Erro de função inexistente (RPC) | Algum `.sql` não foi executado | Rode todos, na ordem, no SQL Editor |
| Link de recuperação abre `localhost` | **Site URL** incorreto | Ajuste em Authentication → URL Configuration |
| "O serviço de vídeo ainda não está configurado" | Secrets do LiveKit ausentes | Cadastre em Edge Functions → Secrets |

---

## Roadmap

- [x] **Sprint 1** — Cadastro, login, termo LGPD e estrutura de telas
- [x] **Sprint 2** — Agendamento, cancelamento e histórico de saúde
- [x] **Sprint 3** — Gerenciamento de agenda e tela de nova senha
- [x] **Sprint 5** — Teleconsulta por vídeo e painel do médico
- [x] **Sprint 6** — Perfil e direitos do titular (editar, exportar, revogar, excluir) e ajustes de acessibilidade
- [ ] Log de auditoria
- [ ] Proteger `cpf_existe` contra enumeração
- [ ] Fonte ajustável e alto contraste
- [ ] Lembretes de consulta e orientações preventivas
- [ ] Integração com RNDS / HL7 FHIR

---

## Equipe

Squad **Bando de Loucos** — TCC de Desenvolvimento de Sistemas, SENAI-SP.

| Integrante | Papel |
| --- | --- |
| Miguel Soares Machado | Product Owner |
| Felipe de Goes Souza | Scrum Master |
| Guilherme Constantino de Lara | Desenvolvedor |
| Gabriel Augusto Veneruci Siqueira | Desenvolvedor |

Orientador: Prof. Esp. Leandro Gaudio Rosa.
