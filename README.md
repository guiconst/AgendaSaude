# AgendaSaúde

App público de saúde para **agendar consultas**, **acompanhar o histórico médico** e **apoiar a prevenção**, com foco em **acessibilidade** e **proteção de dados (LGPD)**.

> Trabalho de Conclusão de Curso (TCC) — Desenvolvimento de Sistemas, SENAI.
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
- [Problemas comuns](#problemas-comuns)
- [Roadmap](#roadmap)

---

## Telas

> As imagens abaixo mostram o **layout de interface** do AgendaSaúde (com dados de exemplo). Veja em [Funcionalidades](#funcionalidades) o que já está implementado e o que está planejado.

### Início
Saudação personalizada, busca, banner de chamada para agendar, acesso rápido (marcar consulta e meus exames), próximo atendimento e dica de prevenção.

![Tela Início](docs/screenshots/inicio.png)

### Agenda
Escolha do tipo de atendimento (consulta médica ou exames), do dia, do horário disponível e da unidade de saúde mais próxima.

![Tela Agenda](docs/screenshots/agenda.png)

### Histórico de saúde
Linha do tempo de atendimentos e resultados de exames, agrupada por mês, com aviso de que os dados são visíveis apenas para o próprio usuário.

![Tela Histórico](docs/screenshots/historico.png)

### Perfil
Dados da conta, configurações (dados pessoais, privacidade, notificações, ajuda) e botão para sair.

![Tela Perfil](docs/screenshots/perfil.png)

---

## Funcionalidades

**Já implementadas (Sprint 1):**

- ✅ **Cadastro** com nome, CPF, data de nascimento, telefone, e-mail e senha
  - Máscara de CPF (`000.000.000-00`) e **validação dos dígitos verificadores**
  - Senha com no mínimo 8 caracteres
- ✅ **Login** por e-mail e senha
- ✅ **Aviso de CPF já cadastrado**, com atalho para recuperação de senha
- ✅ **Recuperação de senha** (envio do link por e-mail)
- ✅ **Termo de consentimento LGPD**: o uso do app só é liberado após o aceite, que é **registrado no banco** com a versão do termo e a data/hora
- ✅ **Estrutura de navegação** com as quatro abas: Início, Agenda, Histórico e Perfil
- ✅ Tela de Início com saudação pelo nome do usuário e atalhos
- ✅ Tela de Perfil com nome, e-mail, avatar com iniciais e botão **Sair da conta**
- ✅ Foco visível (`:focus-visible`), `role="alert"` nas mensagens de erro e campos com `autocomplete` adequados (acessibilidade)

**Sprints 2 e 3:**

- ✅ Agendamento (especialidade, dia, horário), com bloqueio de horário duplo, e cancelamento
- ✅ Histórico de saúde: atendimentos passados e registros manuais (vacinas, exames etc.)
- ✅ Tela de nova senha após a recuperação

**Sprint 5 — Teleconsulta:**

- ✅ Consultas por videochamada dentro do app, com o médico do horário escolhido
- ✅ Painel do médico ("Minha agenda") e botão "Entrar na consulta" liberado só na janela da consulta
- ✅ Termo de consentimento **v1.1** (teleconsulta, sem gravação): quem aceitou a 1.0 precisa aceitar de novo

**Planejadas (próximas sprints):**

- ⏳ Lembretes e notificações, dicas de prevenção
- ⏳ Direitos do titular (LGPD): editar perfil, revogar consentimento, excluir conta, exportar dados

---

## Fluxo do app

```mermaid
flowchart TD
    A[Abre o app] --> B{Tem sessão?}
    B -- Não --> C[Auth: entrar / criar conta / recuperar senha]
    C --> B
    B -- Sim --> D{Aceitou o termo v1.0?}
    D -- Não --> E[Termo de consentimento]
    E -- Aceita --> F[App: Início · Agenda · Histórico · Perfil]
    E -- Recusa --> G[Faz logout e mostra aviso] --> C
    D -- Sim --> F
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
    F->>F: confere: é o paciente ou o médico desta consulta? está na janela?
    F->>F: assina um token só para a sala desta consulta
    F-->>P: endereço do LiveKit + token
    P->>L: entra na videochamada com o token (a sala nasce quando o 1º entra)
```

- **Janela de entrada:** de 10 minutos antes até 30 minutos depois do horário. Essa regra é aplicada **no servidor**; o app só repete para mostrar o botão.
- **Papéis:** `paciente` (padrão) e `medico`. O papel não pode ser alterado pelo app: só por SQL. Médicos são cadastrados pela equipe.
- **Painel do médico:** o médico entra com o mesmo login e vê "Minha agenda", só com as consultas dos horários dele e o **nome** do paciente (nunca o histórico). Ao entrar na sala, a consulta vira "em andamento"; ao encerrar, "realizada".
- **Privacidade:** só entra quem tem token, e o token vale só para a sala daquela consulta (até 90 min após o início). Sem gravação.

### Configuração da videochamada

1. Crie uma conta grátis em [cloud.livekit.io](https://cloud.livekit.io) (plano **Build**: sem cartão e com limite rígido, ou seja, nunca gera cobrança) e crie um projeto.
2. Em *Settings → API keys*, copie a **URL** (`wss://…livekit.cloud`), a **API Key** e o **API Secret**. No Supabase, em **Edge Functions → Secrets**, crie `LIVEKIT_URL`, `LIVEKIT_API_KEY` e `LIVEKIT_API_SECRET`. **Nunca** coloque esses valores no front nem no repositório.
3. Rode [`supabase/sprint5_teleconsulta.sql`](supabase/sprint5_teleconsulta.sql) no SQL Editor.
4. Publique a função: `supabase functions deploy sala-video` (com `verify_jwt` ligado).
5. Cadastre os médicos (conta no Auth + `papel = 'medico'` em `profiles` + linha em `medicos`) e rode `select gerar_horarios(21);` para criar os horários deles.

---

## Tecnologias

| Camada | Tecnologia |
| --- | --- |
| Front-end | [React 18](https://react.dev) + [Vite 5](https://vitejs.dev) |
| Ícones | [lucide-react](https://lucide.dev) |
| Back-end e banco | [Supabase](https://supabase.com) (Auth + Postgres com Row Level Security) |
| Videochamada | [LiveKit Cloud](https://livekit.io) (plano grátis, sem cartão; sala por consulta, token por pessoa, sem gravação) |
| Servidor da videochamada | Supabase Edge Function (`sala-video`, Deno) |
| Deploy | [Vercel](https://vercel.com) |

---

## Estrutura do projeto

```
AgendaSaude/
├── docs/
│   └── screenshots/        # Imagens usadas neste README
├── src/
│   ├── main.jsx            # Ponto de entrada do React
│   ├── App.jsx             # Controla sessão e consentimento, decide qual tela mostrar
│   ├── Auth.jsx            # Login, cadastro e recuperação de senha
│   ├── Termo.jsx           # Termo de consentimento LGPD
│   ├── Shell.jsx           # Navegação por abas (Início, Agenda, Histórico, Perfil)
│   ├── supabase.js         # Cliente do Supabase (lê as variáveis de ambiente)
│   └── styles.css          # Estilos globais
├── supabase/
│   ├── schema.sql          # Sprint 1: perfis, consentimentos, RLS, trigger e função do banco
│   ├── sprint2.sql         # Sprint 2: especialidades, unidades, horários, agendamentos, registros
│   ├── sprint5_teleconsulta.sql  # Sprint 5: médicos, horários por médico, ciclo da teleconsulta
│   └── functions/
│       └── sala-video/     # Edge Function que autoriza a entrada e emite o token da sala
├── index.html
├── vite.config.js
├── package.json
├── .env.example            # Modelo das variáveis de ambiente
└── .gitignore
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
2. Em **SQL Editor**, cole e execute o conteúdo de [`supabase/schema.sql`](supabase/schema.sql).
3. Em **Authentication → Providers → Email**, desative **Confirm email** (assim o usuário entra direto após o cadastro).
4. Em **Authentication → URL Configuration**, ajuste o **Site URL**:
   - local: `http://localhost:5173`
   - produção: a URL da Vercel (usada nos links do e-mail de recuperação de senha)

### 3. Configure as variáveis de ambiente

```bash
cp .env.example .env
```

Preencha o `.env` com os valores de **Supabase → Project Settings → API**:

```env
VITE_SUPABASE_URL=https://SEU-PROJETO.supabase.co
VITE_SUPABASE_ANON_KEY=sua-chave-anon-public
```

> ⚠️ **Nunca suba o `.env` para o GitHub** (ele já está no `.gitignore`) e **nunca use a chave `service_role` no front-end**. Use somente a chave `anon`.

### 4. Rode

```bash
npm run dev
```

Acesse http://localhost:5173.

### Scripts disponíveis

| Comando | O que faz |
| --- | --- |
| `npm run dev` | Servidor de desenvolvimento com hot reload |
| `npm run build` | Gera a versão de produção na pasta `dist/` |
| `npm run preview` | Serve localmente a versão gerada pelo build |

---

## Banco de dados

O arquivo [`supabase/schema.sql`](supabase/schema.sql) cria:

| Item | Descrição |
| --- | --- |
| `profiles` | Dados do usuário: nome, CPF (único), data de nascimento e telefone. Ligada a `auth.users`. |
| `consentimentos` | Registro de cada aceite do termo LGPD: usuário, versão do termo e data/hora. |
| Políticas RLS | Cada usuário só consegue **ler o próprio perfil** e **ler/registrar os próprios consentimentos**. |
| Trigger `on_auth_user_created` | Cria automaticamente o perfil quando uma conta é criada, usando os dados enviados no cadastro. |
| Função `cpf_existe(c)` | Retorna apenas `true`/`false` para avisar que o CPF já tem conta, sem expor dados. |
| `medicos`, `profiles.papel` | (Sprint 5) Médicos, com especialidade e CRM. O papel do usuário só muda por SQL. |
| `horarios.medico_id` | (Sprint 5) Cada horário de consulta pertence a um médico; exames seguem por unidade. |
| `agendamentos.status` | `confirmado` → `em_andamento` → `realizada` (ou `cancelado`). |
| Funções `meus_atendimentos`, `minha_agenda`, `encerrar_consulta` | (Sprint 5) Leituras e ações por papel, sem abrir as tabelas diretamente. |

> As Sprints 2 e 5 estão em [`supabase/sprint2.sql`](supabase/sprint2.sql) e [`supabase/sprint5_teleconsulta.sql`](supabase/sprint5_teleconsulta.sql); rode-os depois do `schema.sql`.

---

## Deploy na Vercel

1. Importe o repositório na [Vercel](https://vercel.com/new). O preset **Vite** é detectado automaticamente (build `npm run build`, saída `dist`).
2. Em **Settings → Environment Variables**, cadastre para Production, Preview e Development:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Faça o deploy (ou **Redeploy**, se as variáveis foram criadas depois).

> As variáveis `VITE_*` são embutidas **no momento do build**. Se você alterá-las, é preciso fazer um novo deploy.

---

## Segurança e LGPD

- Dados de saúde são **dados sensíveis** pela LGPD. O app exige **consentimento explícito** antes do uso e registra o aceite no banco, com a versão do termo (`VERSAO_TERMO` em `src/Termo.jsx`).
- Quem **não aceita** o termo é desconectado e não acessa o app.
- O **Row Level Security** do Postgres garante que um usuário nunca leia dados de outro.
- O CPF é salvo apenas com dígitos e é único por conta.
- **Teleconsulta:** o termo v1.1 informa que a chamada não é gravada e que o serviço de vídeo (LiveKit) pode processar a transmissão fora do Brasil, apenas durante a consulta. O médico só enxerga o nome do paciente das consultas dos próprios horários.
- A chave `anon` do Supabase é pública por natureza; a proteção dos dados vem das políticas RLS, não do sigilo dessa chave.

**Pontos de atenção conhecidos:**

- A função `cpf_existe` pode ser chamada sem login, o que permite descobrir se um CPF já tem conta. É um compromisso consciente para dar o aviso de "CPF já cadastrado"; em produção, considere limitar a taxa de chamadas.
- O e-mail de recuperação de senha é enviado, mas a tela para **definir a nova senha** após clicar no link ainda não foi implementada.

---

## Problemas comuns

| Sintoma | Causa provável | Solução |
| --- | --- | --- |
| **Tela branca** no site publicado | Variáveis `VITE_SUPABASE_*` não cadastradas na Vercel (o app quebra com `supabaseUrl is required`) | Cadastre as variáveis e faça **Redeploy** |
| Tela branca local | Falta o arquivo `.env` | `cp .env.example .env` e preencha |
| `npm ci` falha com "lock file out of sync" | `package.json` e `package-lock.json` com versões diferentes (ex.: Vite) | Rode `npm install` e commit dos dois arquivos |
| Cadastro funciona, mas pede confirmação de e-mail | **Confirm email** está ativado no Supabase | Desative em Authentication → Providers → Email |
| Erro ao cadastrar / `cpf_existe` não existe | `schema.sql` não foi executado | Rode o arquivo no SQL Editor do Supabase |
| Link de recuperação abre `localhost` | **Site URL** do Supabase incorreto | Ajuste em Authentication → URL Configuration |

---

## Roadmap

- [x] **Sprint 1** — Cadastro, login, termo LGPD e estrutura de telas
- [x] **Sprint 2** — Agendamento de consultas e exames
- [x] **Sprint 3** — Histórico de saúde e tela de nova senha
- [ ] **Sprint 4** — Notificações, lembretes e dicas de prevenção
- [x] **Sprint 5** — Teleconsulta por vídeo e painel do médico
- [ ] Edição de dados pessoais e configurações de privacidade (direitos do titular)

---

## Equipe

Squad **Bando de Loucos** — TCC de Desenvolvimento de Sistemas, SENAI.
