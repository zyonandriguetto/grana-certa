# 💸 GranaCerta: educação financeira para jovens

Projeto da **Atividade Avaliativa A3: Projeto Final em Spring Boot Java** (UniCuritiba).

## O problema

Na seção [Meu BC – Perguntas Frequentes](https://www.bcb.gov.br/meubc/faqs), o Banco Central do Brasil reúne dúvidas sobre orçamento, juros, cartão de crédito, empréstimos, Pix e golpes. O tema escolhido foi **Educação financeira para jovens**: muita gente chega à vida adulta sem saber montar um orçamento, cai no rotativo do cartão e não reconhece os golpes mais comuns com Pix.

## A solução

O **GranaCerta** junta três frentes:

| Frente | O que o jovem faz |
|---|---|
| **Prática** | Registra mesada/salário e gastos, vê para onde foi o dinheiro, acompanha a **regra 50-30-20** aplicada aos próprios gastos, recebe um **score de saúde financeira** e dicas automáticas, e cria **metas** com depósitos e valor mensal sugerido. |
| **Teoria gamificada** | Segue uma **trilha de lições** baseadas nos temas do Meu BC (orçamento, juros compostos, cartão e rotativo, Pix e golpes, empréstimos/CET/Registrato, reserva de emergência), responde **quizzes** com correção comentada, ganha pontos e aparece no **ranking**. |
| **Simuladores** | Juros compostos, **rotativo do cartão** (com o teto de 100% da Lei 14.690/2023) e **à vista x parcelado** (calcula os juros escondidos no "sem juros"). |

Além da API, o projeto inclui um **site de gerenciamento de dados** (`app.html`): uma tela web onde é possível consultar, criar, editar e excluir os registros, que são gravados direto no Supabase. Veja a seção [Site (front-end)](#site-front-end).

## Tecnologias

- **Java 21** + **Spring Boot 3.5** (Web, Data JPA, Validation)
- **API REST** em JSON (`@RestController`), erros no formato RFC 9457 (`application/problem+json`)
- **PostgreSQL no Supabase** (banco oficial) · H2 em memória (perfil de demonstração/testes)
- **JPA / Hibernate**
- **Front-end:** HTML, CSS e JavaScript puros em um único arquivo (sem framework, sem build, sem Node), servido pelo próprio Spring Boot
- Testes: JUnit 5 + MockMvc

## Arquitetura

```
src/main
├── java/br/com/granacerta
│   ├── model/        → entidades JPA e enums
│   ├── repository/   → acesso a dados (Spring Data JPA)
│   ├── service/      → regras de negócio (CRUD, painel, quiz, simuladores)
│   ├── dto/          → contratos JSON: Request (entrada validada) e Response (saída)
│   ├── controller/   → @RestController: rotas HTTP + TratadorDeErros
│   └── config/       → carga de dados de exemplo
└── resources
    ├── application*.properties
    └── static/app.html   → site de gerenciamento de dados (front-end)
supabase/             → script SQL de segurança (RLS) para rodar no Supabase
```

Os controllers não expõem as entidades JPA diretamente (elas têm referências circulares, como `Usuario ↔ Transacao ↔ Meta`): entram `*Dto.Request` e saem `*Dto.Response`.

### Caminho dos dados

```
Navegador (app.html)  ──fetch /api/...──▶  Spring Boot (API REST)  ──JDBC──▶  Supabase (PostgreSQL)
```

O site **não fala com o Supabase diretamente**: todas as leituras e gravações passam pela API, que valida os dados e aplica as regras de negócio antes de gravar. Por isso nenhuma chave do Supabase fica exposta no navegador e o RLS (veja o passo 3 de [Como rodar](#como-rodar)) continua bloqueando o acesso externo às tabelas.

## Entidades (7, todas relacionadas)

```
Usuario 1───N Transacao N───1 Categoria
   │              │
   │              N
   │              │ (depósito opcional)
   ├──────1───N Meta
   │
   └──────1───N Tentativa N───1 Licao 1───N Pergunta
```

| Entidade | Descrição |
|---|---|
| `Usuario` | Jovem que usa a plataforma (nome, e-mail, nascimento, renda/mesada, avatar) |
| `Categoria` | Tipo de receita ou despesa + classificação 50-30-20 (necessidade, desejo, poupança) |
| `Transacao` | Entrada/saída de dinheiro; pode ser marcada como compra por impulso e ligada a uma meta |
| `Meta` | Objetivo de poupança com valor e prazo; progresso calculado pelos depósitos |
| `Licao` | Conteúdo educativo da trilha (tema, nível, texto, fonte) |
| `Pergunta` | Questão de múltipla escolha (A–D) com explicação |
| `Tentativa` | Resultado de um usuário em um quiz (acertos, pontos, data) |

## Site (front-end)

O arquivo [`src/main/resources/static/app.html`](src/main/resources/static/app.html) é uma página única que consome a API. Como o Spring Boot serve tudo que está em `static/`, o site fica na **mesma origem** da API, então não é preciso configurar CORS nem instalar nada além do que o backend já usa.

**Endereço:** `http://localhost:8080/app.html`
(a rota `/` continua sendo o resumo JSON da API, que serve de health check.)

### O que dá para fazer

| Aba | Campos editáveis |
|---|---|
| **Transações** | descrição, valor, data, compra por impulso, usuário, categoria, depósito em meta (opcional) |
| **Metas** | título, descrição, valor da meta, prazo, emoji, dono. A barra de progresso é calculada pela API |
| **Categorias** | nome, tipo (receita/despesa), classificação 50-30-20, cor, ícone |
| **Usuários** | nome, e-mail, data de nascimento, renda/mesada, avatar |
| **Lições** | título, tema, resumo, conteúdo, nível, fonte, ícone, ordem na trilha |
| **Perguntas** | enunciado, alternativas A–D, alternativa correta, explicação, lição |

Recursos da tela:

- **Criar, editar e excluir** por formulário, com os campos de ligação (usuário, categoria, meta, lição) preenchidos por listas carregadas da própria API.
- **Filtro de texto** na tabela de cada aba.
- **Contadores** nas abas e indicador de **API online/offline** no topo.
- **Mensagens de erro da API** exibidas no formulário (campos inválidos, e-mail repetido, categoria com transações etc.), usando o formato de erros descrito na seção [Erros](#erros).
- Aviso **"Salvo no Supabase ✓"** a cada gravação bem-sucedida.
- Tema **claro/escuro** automático, conforme o sistema do usuário.

### Conferindo no Supabase

1. Abra o site, edite ou crie um registro e clique em **Salvar**.
2. No painel do Supabase, vá em **Table Editor** e abra a tabela correspondente (`usuarios`, `categorias`, `transacoes`, `metas`, `licoes`, `perguntas`).
3. Atualize a tabela: a alteração já está lá. O inverso também vale: o que for alterado no Supabase aparece no site ao trocar de aba ou recarregar a página.

### Limitações atuais

- O site cobre o **CRUD das 6 entidades**. As telas de painel mensal com gráficos, quiz, simuladores, ranking e tentativas ainda não existem na interface, mas as rotas já estão prontas na API (veja [Rotas da API](#rotas-da-api)).
- **Não há login.** Quem acessa o site consegue alterar e excluir qualquer dado. Está adequado para demonstração e uso local; antes de publicar na internet, adicione autenticação (por exemplo, Spring Security) ou restrinja o acesso.
- Se o site for hospedado **fora** do Spring Boot (Vercel, Netlify, GitHub Pages), será preciso liberar CORS na API (por exemplo, com `WebMvcConfigurer#addCorsMappings` para `/api/**`) e apontar as chamadas `fetch` para a URL do backend.

## Jogo para celular (APK)

A pasta [`app-celular/`](app-celular) transforma o GranaCerta em um jogo Android. Ele fala **direto com o Supabase** (biblioteca `supabase-js`, chave publicável) e usa **as mesmas tabelas** da API: o que o jogador faz no celular aparece no Supabase e no site, e o contrário também.

| Aba | O que faz | Tabela gravada |
|---|---|---|
| **Trilha** | As lições viram fases; a próxima libera com 60% de acertos; 1 a 3 estrelas | `tentativas` |
| **Quiz** | Uma pergunta por vez, correção na hora com explicação, combo de acertos; 10 pts por acerto + 20 se gabaritar (igual à API) | `tentativas` |
| **Grana** | Saldo do mês, score de saúde financeira, regra 50-30-20, lançar e apagar movimentações | `transacoes` |
| **Metas** | Progresso, valor mensal sugerido, depositar, criar e apagar | `metas`, `transacoes` |
| **Ranking** | Pódio e classificação por pontos | (só leitura) |
| **Mais** | Simuladores (juros compostos, rotativo, à vista x parcelado), editar e trocar de jogador | `usuarios` |

**Instalar:** baixe [`app-celular/apk/GranaCerta.apk`](app-celular/apk/GranaCerta.apk) no celular (Android 8 ou mais novo), abra o arquivo e permita "instalar apps desconhecidos".

**Permissões no Supabase:** o app usa a chave publicável, então precisa que o RLS libere o acesso dele. Rode [`app-celular/supabase/acesso-app.sql`](app-celular/supabase/acesso-app.sql) **depois** do `supabase/habilitar-rls.sql`: o app passa a **ler** todas as tabelas e a **gravar só** em `usuarios`, `transacoes`, `metas` e `tentativas`. Lições, perguntas e categorias continuam sendo editadas só pela API/site.

Como gerar o APK de novo: veja [`app-celular/README.md`](app-celular/README.md).

## Rotas da API

Todas as entidades seguem o mesmo padrão REST:

| Método | Rota | Ação | Resposta |
|---|---|---|---|
| GET | `/api/{recurso}` | Listar | `200` |
| GET | `/api/{recurso}/{id}` | Buscar um | `200` |
| POST | `/api/{recurso}` | Criar | `201` + cabeçalho `Location` |
| PUT | `/api/{recurso}/{id}` | Atualizar | `200` |
| DELETE | `/api/{recurso}/{id}` | Excluir | `204` |

Recursos: `usuarios`, `categorias`, `transacoes`, `metas`, `licoes`, `perguntas`, `tentativas`.

Filtros: `/api/transacoes?usuarioId=`, `/api/metas?usuarioId=`, `/api/perguntas?licaoId=`.

Outras rotas:

| Rota | O que devolve |
|---|---|
| `GET /` ou `GET /api` | Resumo da API com o total de registros (serve de health check) |
| `GET /api/ranking` | Usuários ordenados pela pontuação nos quizzes |
| `GET /api/usuarios/{id}/painel?mes=2026-11` | Painel financeiro do mês (padrão: mês atual) |
| `GET /api/quiz/{licaoId}` | Perguntas da lição, **sem** o gabarito |
| `POST /api/quiz/{licaoId}` | Corrige, grava a tentativa e devolve o gabarito comentado |
| `GET /api/simuladores` | Lista os simuladores |
| `GET /api/simuladores/juros-compostos?inicial=&mensal=&taxa=&meses=` | Juros compostos |
| `GET /api/simuladores/cartao-rotativo?divida=&taxa=&meses=` | Rotativo do cartão |
| `GET /api/simuladores/parcelado-ou-avista?preco=&desconto=&parcelas=&rendimento=` | À vista x parcelado |

### Erros

| Status | Quando | Corpo |
|---|---|---|
| `400` | Validação falhou, JSON ilegível ou parâmetro inválido | `{ "title": "Dados inválidos", "erros": { "campo": "mensagem" } }` |
| `404` | Registro não existe | `{ "title": "Registro não encontrado", "detail": "..." }` |
| `409` | E-mail já cadastrado ou violação de integridade no banco | `{ "title": "...", "detail": "..." }` |
| `422` | Regra de negócio (ex.: excluir categoria que tem transações) | `{ "title": "Regra de negócio", "detail": "..." }` |

### Exemplos

```bash
# criar usuário
curl -i -X POST http://localhost:8080/api/usuarios -H "Content-Type: application/json" \
  -d '{"nome":"Ana","email":"ana@x.com","dataNascimento":"2008-03-10","rendaMensal":500}'

# responder um quiz (chaves = id da pergunta, valores = letra marcada)
curl -X POST http://localhost:8080/api/quiz/1 -H "Content-Type: application/json" \
  -d '{"usuarioId":1,"respostas":{"1":"A","2":"C","3":"B"}}'
```

## Como rodar

### Pré-requisitos
- **JDK 21+** (não precisa instalar Maven: o projeto tem o Maven Wrapper `mvnw`)
- Um projeto no **[Supabase](https://supabase.com)**
- Um navegador atual (Chrome, Edge, Firefox ou Safari) para o site

### 1. Conectar no Supabase

1. No painel do projeto, clique em **Connect** e escolha **Session pooler**.
2. Copie `.env.example` para `.env` (o `.env` não vai para o git) e preencha com os dados do painel:

```properties
DB_URL=jdbc:postgresql://aws-0-REGIAO.pooler.supabase.com:5432/postgres?sslmode=require
DB_USER=postgres.SEU_PROJECT_REF
DB_PASS=sua_senha_do_banco
```

Também funciona definindo `DB_URL`, `DB_USER` e `DB_PASS` como variáveis de ambiente (elas têm prioridade sobre o `.env`).

> **Por que o Session pooler?** A conexão direta (`db.<ref>.supabase.co`) é só IPv6 no plano gratuito. O Session pooler funciona em redes IPv4 e aceita prepared statements. Se preferir o Transaction pooler (porta `6543`), acrescente `&prepareThreshold=0` na `DB_URL`.

### 2. Rodar
```bash
# Linux/macOS
./mvnw spring-boot:run
# Windows
mvnw.cmd spring-boot:run
```

Depois de subir:

| O quê | Endereço |
|---|---|
| **Site (gerenciar dados)** | http://localhost:8080/app.html |
| API (resumo / health check) | http://localhost:8080/api |

Na primeira execução as tabelas são criadas pelo Hibernate (`ddl-auto=update`) e o banco é populado com 3 usuários, 12 categorias, 6 meses de transações, metas, 6 lições e 21 perguntas.

### 3. Proteger as tabelas (uma vez só)

Tabelas criadas por ORM no schema `public` do Supabase nascem **sem Row Level Security**, e a chave `anon` do Supabase é pública. Depois da primeira execução, rode o conteúdo de [`supabase/habilitar-rls.sql`](supabase/habilitar-rls.sql) no **SQL Editor** do Supabase. A aplicação (e o site, que passa por ela) não é afetada, porque conecta como `postgres` (dono das tabelas).

### Rodar sem Supabase (demonstração rápida)
```bash
./mvnw spring-boot:run -Dspring-boot.run.profiles=h2
```
Os dados ficam em memória e são recriados a cada execução. Não precisa de `.env`. O site também funciona nesse modo (em http://localhost:8080/app.html), mas nada é gravado no Supabase, e o console do H2 fica em http://localhost:8080/h2-console.

### Testes
```bash
./mvnw test
```
Os testes usam o perfil `h2` e cobrem todos os endpoints de leitura, o CRUD com validação, o formato dos erros, o quiz, as regras de negócio e os cálculos dos simuladores.

## Problemas comuns

| Sintoma | Causa provável e solução |
|---|---|
| O site mostra **"API offline"** | O backend não está rodando ou o site foi aberto como arquivo (`file://`). Suba o Spring Boot e acesse por `http://localhost:8080/app.html`. |
| O backend não sobe e reclama de `DB_URL` | O `.env` está faltando ou incompleto. Confira `DB_URL`, `DB_USER` e `DB_PASS` (ou use o perfil `h2`). |
| Erro de conexão com o Supabase em rede só-IPv4 | Use o endereço do **Session pooler**, não a conexão direta. |
| Alterei no site mas não vejo no Supabase | Atualize o Table Editor e confira se o projeto do `.env` é o mesmo que você está olhando. Se estiver no perfil `h2`, os dados não vão para o Supabase. |
| Ao excluir uma categoria aparece erro 422 | Regra de negócio: a categoria ainda tem transações. Mova ou exclua essas transações antes. |
| "Já existe alguém com esse e-mail" (409) | O e-mail precisa ser único entre os usuários. |
| `/app.html` dá 404 | O arquivo não está em `src/main/resources/static/`. Coloque-o lá e reinicie (ou recompile) o projeto. |

## Aviso

Os simuladores e lições têm fins educativos e não são recomendação de investimento. Conteúdo inspirado no material público do Banco Central do Brasil.
