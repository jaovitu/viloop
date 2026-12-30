# PRD.md — Viloop MVP

## 1. Visão do Produto
A **Viloop** (`viloop.com.br`) é uma plataforma SaaS que centraliza a criação de vídeos curtos (9:16 — YouTube Shorts, TikTok e Reels) para canais e páginas dark (faceless). Em vez de alternar entre múltiplas ferramentas para roteiro, voz, cenas e edição, o usuário cria, personaliza e exporta o vídeo completo em um único estúdio baseado em blocos narrativos.

## 2. Objetivo do MVP
Entregar o fluxo completo de ponta a ponta — da ideia ao MP4 1080×1920 renderizado — com controle real de edição por blocos (roteiro, voz, cenas e legendas), validando retenção e usabilidade com os primeiros usuários da lista de espera.

---

## 3. Fluxo Principal do Usuário (Estúdio Viloop)

O estúdio segue uma estrutura linear em **4 etapas** com preview interativo 9:16 ao lado:
`1. Roteiro` → `2. Voz` → `3. Cenas` → `4. Legendas` → `Exportar`

### Etapa 0 — Criação do Projeto
- O usuário cria um novo vídeo definindo:
  - **Tema / Prompt** (ex: *"Por que navios evitam o Ponto Nemo?"*)
  - **Nicho / Tom** (Curiosidades, Mistérios, História, Finanças, Estoicismo, Documentário, etc.)
  - **Idioma** (PT-BR, EN-US, ES)
  - **Duração alvo** (ex: 30s, 45s, 60s)
  - **Estilo visual inicial** (ex: Documentário Sombrio, Cinematográfico, Ilustração Dark, Editorial)

### Etapa 1 — Roteiro (Blocos Narrativos)
- A IA gera o roteiro já estruturado em **blocos curtos** com papel narrativo definido (`Gancho`, `Contexto`, `Tensão`, `Desenvolvimento`, `Fecho/Loop`).
- **Ações do usuário:**
  - Editar o texto de qualquer bloco manualmente.
  - Pedir para a IA reescrever um bloco específico ou o roteiro inteiro.
  - Adicionar, remover ou reordenar blocos.

### Etapa 2 — Voz (Narração Sincronizada)
- O usuário escolhe uma voz (filtrável por idioma e tom) e dispara a síntese de áudio.
- O backend gera o áudio de cada bloco (ou do vídeo com divisão por bloco) junto com os **timestamps palavra por palavra** (`word`, `startMs`, `endMs`).
- **Ações do usuário:**
  - Ouvir o preview da voz antes de gerar.
  - Trocar a voz e regerar o áudio de todos os blocos ou apenas de um bloco editado.
  - Ajustar velocidade/ritmo básico da narração (se suportado pelo provedor).

### Etapa 3 — Cenas 9:16 (Visual e Movimento)
- Para cada bloco do roteiro, o sistema gera um prompt visual coerente com o estilo escolhido e gera a mídia vertical (`9:16`).
- **Ações do usuário:**
  - Visualizar a cena vinculada a cada bloco.
  - Editar o prompt visual e **regerar** a imagem de um bloco específico.
  - Fazer **upload de mídia própria** (imagem ou clipe curto) para substituir a cena de um bloco.
  - Escolher o efeito de movimento/transição da cena (ex: `Zoom-in suave`, `Zoom-through`, `Pan lateral`, `Estático`).
  - (Opcional no estúdio) Ativar trilha sonora de fundo da biblioteca padrão com controle de volume.

### Etapa 4 — Legendas & Preview em Tempo Real
- As legendas são montadas automaticamente a partir dos timestamps da Etapa 2, em blocos curtos (2 a 3 palavras) com destaque palavra por palavra.
- **Ações do usuário:**
  - Escolher entre presets de legenda (ex: *Impacto Dark*, *Minimal Clean*, *Highlight Amarelo/Roxo*).
  - Personalizar cor de destaque, posição vertical e tamanho da fonte.
  - Corrigir a grafia de qualquer palavra na legenda sem precisar regerar o áudio.
  - Assistir ao **preview fiel em tempo real** (Remotion Player) clicando em qualquer bloco para pular direto ao trecho.

### Exportação
- O usuário clica em **Exportar Vídeo (1080×1920)**.
- O vídeo entra em fila assíncrona de renderização com barra de progresso em tempo real.
- Ao concluir, o usuário pode assistir ao resultado final e fazer download do arquivo `.mp4`.

---

## 4. Requisitos Funcionais Complementares (MVP)
- **Autenticação:** Login por e-mail/senha ou Magic Link / Google OAuth.
- **Dashboard de Projetos:** Listagem de vídeos criados com status (`Rascunho`, `Gerando`, `Pronto`, `Erro`), thumbnail da primeira cena e ação para duplicar ou excluir.
- **Sistema de Créditos / Limites:** Controle simples de saldo por usuário para evitar abuso de APIs pagas (ex: débito ao gerar voz, imagem ou renderizar vídeo).

## 5. Fora do Escopo do MVP (Pós-v1)
- Timeline multipista livre estilo Premiere/CapCut.
- Publicação automática direta nas APIs do YouTube/TikTok/Instagram.
- Geração de vídeo-para-vídeo (AI video generation) em todas as cenas (pode entrar depois como um novo adaptador de mídia).
- Multi-usuário / equipes e cobrança recorrente complexa (no início, créditos podem ser liberados manualmente ou via checkout simples).

---

## 6. Etapas de Execução (Sem prazo engessado)

### Etapa 1 — Fundação & Roteiro
- Setup do monorepo (`pnpm` + `Turborepo`), banco PostgreSQL com Prisma, Redis/BullMQ e AWS S3.
- Autenticação básica e CRUD de Projetos.
- Interface `IScriptGenerator` + primeiro adaptador de LLM.
- Tela de criação de projeto + Editor de Roteiro por blocos (`1. Roteiro`).

### Etapa 2 — Voz & Cenas (Pipeline de Assets)
- Interface `ITtsProvider` + adaptador inicial (com extração de timestamps por palavra) + upload do áudio no S3.
- Interface `IImageGenerator` + adaptador inicial (9:16) + upload de mídia própria no S3.
- Filas assíncronas no BullMQ para geração em lote sem travar a API.
- Abas `2. Voz` e `3. Cenas` funcionais no frontend.

### Etapa 3 — Estúdio Interativo & Legendas (Remotion)
- Pacote compartilhado `packages/video` com composições Remotion (cenas 9:16, efeitos de movimento/zoom, transições, áudio e legendas dinâmicas palavra por palavra).
- Integração do **Remotion Player** no `apps/web` sincronizado com os blocos.
- Aba `4. Legendas` (presets, cor de destaque, posição e correção manual de palavras).

### Etapa 4 — Renderização Final, Créditos & Polimento
- Worker de renderização no `apps/api` (BullMQ + Remotion Renderer) gerando MP4 1080×1920 e salvando no S3 com URL assinada para download.
- Controle de créditos/uso por usuário e tratamento robusto de falhas/retentativas nas filas.
- Deploy de produção e liberação para os primeiros convidados da lista de espera.