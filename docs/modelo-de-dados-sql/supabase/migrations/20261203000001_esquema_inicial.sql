-- =====================================================================
-- Plataforma pessoal de estudos: esquema inicial
--
-- Princípios:
--  * Toda tabela tem user_id e Row Level Security: cada pessoa só acessa
--    as próprias linhas (auth.uid()).
--  * Sem limites artificiais de quantidade (semestres, disciplinas etc.).
--  * Valores de "tipo"/"status" usam CHECK em texto, para evoluir sem
--    migrações complexas de ENUM.
--  * Exclusões em cascata seguem a hierarquia:
--    programa → semestre → disciplina → unidade/aula.
--    Materiais, questões e cartões sobrevivem à exclusão da disciplina
--    (ficam "sem disciplina") para não se perder conteúdo.
-- =====================================================================

create extension if not exists unaccent with schema extensions;
create extension if not exists pg_trgm with schema extensions;

-- ---------------------------------------------------------------------
-- Funções utilitárias
-- ---------------------------------------------------------------------

-- unaccent "imutável", necessário para colunas geradas e índices.
create or replace function public.f_unaccent(text)
returns text
language sql
immutable
parallel safe
strict
set search_path = ''
as $$ select extensions.unaccent('extensions.unaccent'::regdictionary, $1) $$;

-- Vetor de busca em português, sem acentos.
create or replace function public.pt_tsv(text)
returns tsvector
language sql
immutable
parallel safe
set search_path = ''
as $$ select to_tsvector('pg_catalog.portuguese'::regconfig, public.f_unaccent(coalesce($1, ''))) $$;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ---------------------------------------------------------------------
-- Perfil e preferências
-- ---------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null default '',
  course text not null default '',
  institution text not null default '',
  platform_name text not null default 'Meus Estudos',
  accent text not null default 'lilas' check (accent in ('lilas', 'rosa', 'salvia', 'azul', 'bege')),
  theme text not null default 'system' check (theme in ('light', 'dark', 'system')),
  preferences jsonb not null default '{}'::jsonb, -- meta diária, período, bloco de foco...
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Cria o perfil automaticamente quando a conta é criada.
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, display_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'display_name', ''));
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------
-- Estrutura acadêmica
-- ---------------------------------------------------------------------

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  kind text not null default 'graduacao'
    check (kind in ('graduacao', 'residencia', 'especializacao', 'concurso', 'outro')),
  institution text,
  start_date date,
  end_date date,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.terms (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  program_id uuid not null references public.programs (id) on delete cascade,
  name text not null, -- ex.: "1º semestre", "2027.1"
  start_date date,
  end_date date,
  position integer not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subjects (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  term_id uuid not null references public.terms (id) on delete cascade,
  name text not null,
  code text,
  description text,
  color text not null default 'lilas',
  icon text not null default 'book-open',
  workload_hours integer,
  status text not null default 'ativa' check (status in ('ativa', 'concluida', 'arquivada')),
  final_grade numeric(5, 2),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.teachers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.subject_teachers (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  teacher_id uuid not null references public.teachers (id) on delete cascade,
  role text, -- teoria, prática, estágio...
  primary key (subject_id, teacher_id)
);

create table public.units (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  title text not null,
  description text,
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.lessons (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  unit_id uuid references public.units (id) on delete set null,
  title text not null,
  topic text,
  lesson_date date,
  notes text,
  status text not null default 'pendente' check (status in ('pendente', 'em_andamento', 'concluida')),
  position integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Biblioteca
-- ---------------------------------------------------------------------

create table public.materials (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  lesson_id uuid references public.lessons (id) on delete set null,
  kind text not null
    check (kind in ('pdf', 'slides', 'documento', 'imagem', 'artigo', 'protocolo', 'link', 'anotacao')),
  title text not null,
  description text,
  topic text,
  storage_path text, -- caminho no bucket "materiais": <user_id>/<material_id>/<arquivo>
  url text, -- para links
  note_content text, -- para anotações pessoais
  mime_type text,
  size_bytes bigint,
  page_count integer,
  extraction_status text not null default 'pendente'
    check (extraction_status in ('pendente', 'processando', 'concluida', 'sem_texto', 'erro', 'nao_aplicavel')),
  extraction_error text,
  favorite boolean not null default false,
  archived_at timestamptz,
  search tsvector generated always as (
    public.pt_tsv(coalesce(title, '') || ' ' || coalesce(description, '') || ' ' || coalesce(topic, '') || ' ' || coalesce(note_content, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint material_has_content check (storage_path is not null or url is not null or note_content is not null)
);

-- Texto extraído dos arquivos, por página, para busca e para a IA.
create table public.material_chunks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  material_id uuid not null references public.materials (id) on delete cascade,
  position integer not null,
  page_number integer,
  content text not null,
  search tsvector generated always as (public.pt_tsv(content)) stored,
  created_at timestamptz not null default now(),
  unique (material_id, position)
);

create table public.tags (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name text not null,
  color text not null default 'bege',
  created_at timestamptz not null default now()
);
create unique index tags_user_name_idx on public.tags (user_id, lower(name));

create table public.material_tags (
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  material_id uuid not null references public.materials (id) on delete cascade,
  tag_id uuid not null references public.tags (id) on delete cascade,
  primary key (material_id, tag_id)
);

-- ---------------------------------------------------------------------
-- Avaliações, agenda e tempo de estudo
-- ---------------------------------------------------------------------

create table public.assessments (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid not null references public.subjects (id) on delete cascade,
  kind text not null default 'prova' check (kind in ('prova', 'trabalho', 'seminario', 'atividade', 'outro')),
  title text not null,
  due_at timestamptz not null,
  weight numeric(6, 2),
  max_score numeric(6, 2),
  score numeric(6, 2),
  status text not null default 'pendente' check (status in ('pendente', 'entregue', 'realizada', 'cancelada')),
  content_scope text, -- conteúdo cobrado
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.calendar_events (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  assessment_id uuid references public.assessments (id) on delete cascade,
  kind text not null default 'estudo'
    check (kind in ('prova', 'trabalho', 'seminario', 'aula', 'revisao', 'simulado', 'meta', 'prazo', 'estudo', 'outro')),
  title text not null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  all_day boolean not null default false,
  recurrence_rule text, -- formato RRULE (RFC 5545)
  planned_by text not null default 'usuario' check (planned_by in ('usuario', 'planejador')),
  completed_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.study_goals (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete cascade,
  title text not null,
  target_minutes integer,
  period text not null default 'semana' check (period in ('dia', 'semana', 'mes')),
  starts_on date,
  ends_on date,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Tempo real dedicado ao estudo (alimenta o painel de desempenho).
create table public.study_sessions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  activity text not null
    check (activity in ('leitura', 'apostila', 'questoes', 'simulado', 'flashcards', 'tutor', 'aula', 'outro')),
  ref_id uuid, -- id do item estudado (apostila, simulado...)
  started_at timestamptz not null default now(),
  ended_at timestamptz,
  duration_seconds integer generated always as (
    case when ended_at is null then null else greatest(0, extract(epoch from (ended_at - started_at))::integer) end
  ) stored
);

-- Itens acessados recentemente e "continuar estudando".
create table public.activity_log (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  entity_type text not null, -- material, aula, apostila, simulado, baralho...
  entity_id uuid not null,
  action text not null default 'abriu' check (action in ('abriu', 'criou', 'editou', 'concluiu')),
  title text not null,
  url text not null,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Inteligência artificial
-- ---------------------------------------------------------------------

-- Versões do prompt de estudo (nenhuma é apagada; uma fica ativa).
create table public.study_prompts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  version integer not null,
  content text not null,
  note text,
  is_active boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, version)
);
create unique index study_prompts_one_active_idx on public.study_prompts (user_id) where is_active;

create table public.ai_settings (
  user_id uuid primary key default auth.uid() references auth.users (id) on delete cascade,
  provider text not null default 'anthropic',
  default_model text not null default 'claude-opus-5-5',
  models_by_task jsonb not null default '{}'::jsonb, -- ex.: {"flashcards": "..."}
  allow_web_search boolean not null default false,
  monthly_budget_usd numeric(8, 2),
  updated_at timestamptz not null default now()
);

-- Uma geração (ex.: estudo dirigido a partir de 3 PDFs), dividida em etapas.
create table public.ai_jobs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  title text not null,
  output_types text[] not null, -- mega_revisao, estudo_dirigido, resumo, tabelas, mapa_mental, ...
  material_ids uuid[] not null default '{}',
  prompt_version integer,
  provider text not null,
  model text not null,
  use_web_search boolean not null default false,
  status text not null default 'na_fila'
    check (status in ('na_fila', 'em_andamento', 'pausado', 'concluido', 'erro', 'cancelado')),
  steps_done integer not null default 0,
  steps_total integer not null default 0,
  error text,
  handout_id uuid, -- apostila gerada/atualizada (FK abaixo)
  input_tokens bigint not null default 0,
  output_tokens bigint not null default 0,
  cost_usd numeric(10, 4) not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  completed_at timestamptz
);

create table public.ai_job_steps (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  job_id uuid not null references public.ai_jobs (id) on delete cascade,
  position integer not null,
  kind text not null, -- sumario, secao, tabelas, questoes_objetivas, gabarito...
  title text not null,
  status text not null default 'pendente' check (status in ('pendente', 'em_andamento', 'concluido', 'erro')),
  output_text text, -- resultado parcial salvo
  output_json jsonb, -- dados estruturados (questões, cartões)
  input_tokens integer,
  output_tokens integer,
  error text,
  attempts integer not null default 0,
  started_at timestamptz,
  completed_at timestamptz,
  unique (job_id, position)
);

-- ---------------------------------------------------------------------
-- Apostilas
-- ---------------------------------------------------------------------

create table public.handouts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  title text not null,
  description text,
  current_version integer not null default 1,
  favorite boolean not null default false,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.ai_jobs
  add constraint ai_jobs_handout_fk foreign key (handout_id) references public.handouts (id) on delete set null;

-- Cada incorporação de material ou edição gera uma nova versão; as antigas ficam.
create table public.handout_versions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  handout_id uuid not null references public.handouts (id) on delete cascade,
  version integer not null,
  content jsonb not null, -- documento estruturado (editor Tiptap/ProseMirror)
  plain_text text, -- para busca
  change_summary text,
  source_job_id uuid references public.ai_jobs (id) on delete set null,
  source_material_ids uuid[] not null default '{}',
  search tsvector generated always as (public.pt_tsv(plain_text)) stored,
  created_at timestamptz not null default now(),
  unique (handout_id, version)
);

-- Seções (sumário), com prioridade e marcação de concluído.
create table public.handout_sections (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  handout_id uuid not null references public.handouts (id) on delete cascade,
  section_key text not null, -- âncora estável entre versões
  title text not null,
  level smallint not null default 1,
  position integer not null,
  priority text check (priority in ('alta', 'media', 'baixa')),
  completed_at timestamptz,
  unique (handout_id, section_key)
);

-- Grifos e anotações presos a um trecho.
create table public.handout_annotations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  handout_id uuid not null references public.handouts (id) on delete cascade,
  version integer not null,
  section_key text,
  block_id text,
  start_offset integer,
  end_offset integer,
  quote text,
  kind text not null default 'grifo' check (kind in ('grifo', 'nota')),
  color text not null default 'lilas',
  note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.handout_bookmarks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  handout_id uuid not null references public.handouts (id) on delete cascade,
  section_key text not null,
  label text,
  created_at timestamptz not null default now(),
  unique (handout_id, section_key)
);

-- ---------------------------------------------------------------------
-- Questões, simulados e caderno de erros
-- ---------------------------------------------------------------------

create table public.questions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  topic text,
  subtopic text,
  difficulty text not null default 'media' check (difficulty in ('facil', 'media', 'dificil')),
  kind text not null default 'objetiva' check (kind in ('objetiva', 'discursiva', 'caso_clinico')),
  stem text not null, -- enunciado
  case_data jsonb, -- caso clínico: identificação, queixa, HMA, história pregressa, sinais vitais, exames...
  options jsonb, -- [{"key":"A","text":"..."}, ...]
  correct_option text,
  option_explanations jsonb, -- {"A":"por que está certa/errada", ...}
  model_answer text, -- resposta-modelo (discursivas e casos)
  explanation text, -- comentário geral do gabarito
  source text not null default 'manual' check (source in ('manual', 'ia', 'material')),
  source_job_id uuid references public.ai_jobs (id) on delete set null,
  source_material_ids uuid[] not null default '{}',
  related_handout_id uuid references public.handouts (id) on delete set null,
  related_section_key text,
  favorite boolean not null default false,
  archived_at timestamptz,
  search tsvector generated always as (
    public.pt_tsv(coalesce(stem, '') || ' ' || coalesce(topic, '') || ' ' || coalesce(subtopic, ''))
  ) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint objective_has_answer check (kind <> 'objetiva' or (options is not null and correct_option is not null))
);

create table public.exams (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  title text not null,
  mode text not null default 'prova' check (mode in ('estudo', 'prova')),
  config jsonb not null default '{}'::jsonb, -- disciplinas, assuntos, quantidade, dificuldade, embaralhar...
  time_limit_seconds integer, -- null = sem cronômetro
  status text not null default 'em_andamento' check (status in ('em_andamento', 'finalizado', 'abandonado')),
  started_at timestamptz not null default now(),
  finished_at timestamptz,
  elapsed_seconds integer not null default 0,
  correct_count integer,
  total_count integer,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.exam_items (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  exam_id uuid not null references public.exams (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  position integer not null,
  option_order text[], -- ordem embaralhada das alternativas
  selected_option text,
  answer_text text,
  is_correct boolean,
  flagged boolean not null default false,
  answered_at timestamptz,
  unique (exam_id, position)
);

-- Toda resposta, dentro ou fora de simulado (histórico e caderno de erros).
create table public.question_attempts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  exam_id uuid references public.exams (id) on delete set null,
  selected_option text,
  answer_text text,
  is_correct boolean, -- null em discursivas ainda não corrigidas
  self_score numeric(4, 2), -- autoavaliação/correção de discursivas (0 a 10)
  time_spent_seconds integer,
  -- clock_timestamp(): hora real de cada linha, mesmo várias na mesma transação
  answered_at timestamptz not null default clock_timestamp()
);

create table public.error_notes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  question_id uuid not null references public.questions (id) on delete cascade,
  reason text check (reason in ('conteudo', 'interpretacao', 'distracao', 'pegadinha', 'tempo', 'chute', 'outro')),
  note text,
  resolved_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (user_id, question_id)
);

-- Caderno de erros: questões com pelo menos um erro, com estatísticas.
create view public.error_notebook
with (security_invoker = true)
as
select
  q.id as question_id,
  q.user_id,
  q.subject_id,
  q.topic,
  q.subtopic,
  q.kind,
  count(a.id) as attempts,
  count(a.id) filter (where a.is_correct = false) as wrong_attempts,
  count(a.id) filter (where a.is_correct = true) as right_attempts,
  max(a.answered_at) filter (where a.is_correct = false) as last_wrong_at,
  (array_agg(a.selected_option order by a.answered_at desc) filter (where a.is_correct = false))[1] as last_wrong_option,
  (array_agg(a.is_correct order by a.answered_at desc))[1] as last_result,
  n.reason,
  n.note,
  n.resolved_at
from public.questions q
join public.question_attempts a on a.question_id = q.id
left join public.error_notes n on n.question_id = q.id
group by q.id, n.id
having count(a.id) filter (where a.is_correct = false) > 0;

-- ---------------------------------------------------------------------
-- Flashcards (repetição espaçada FSRS)
-- ---------------------------------------------------------------------

create table public.decks (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  name text not null,
  description text,
  color text not null default 'rosa',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.flashcards (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  deck_id uuid not null references public.decks (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  topic text,
  front text not null,
  back text not null,
  front_image_path text,
  back_image_path text,
  source text not null default 'manual' check (source in ('manual', 'ia', 'erro')),
  source_job_id uuid references public.ai_jobs (id) on delete set null,
  suspended boolean not null default false,
  search tsvector generated always as (public.pt_tsv(front || ' ' || back || ' ' || coalesce(topic, ''))) stored,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Estado FSRS atual de cada cartão (campos do algoritmo ts-fsrs).
create table public.card_states (
  card_id uuid primary key references public.flashcards (id) on delete cascade,
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  due timestamptz not null default now(),
  stability double precision not null default 0,
  difficulty double precision not null default 0,
  elapsed_days integer not null default 0,
  scheduled_days integer not null default 0,
  learning_steps integer not null default 0,
  reps integer not null default 0,
  lapses integer not null default 0,
  state smallint not null default 0 check (state between 0 and 3), -- 0 novo, 1 aprendendo, 2 revisão, 3 reaprendendo
  last_review timestamptz
);

-- Histórico de cada revisão (1 = Errei, 2 = Difícil, 3 = Bom, 4 = Fácil).
create table public.review_logs (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  card_id uuid not null references public.flashcards (id) on delete cascade,
  rating smallint not null check (rating between 1 and 4),
  state smallint not null,
  due timestamptz not null,
  stability double precision not null,
  difficulty double precision not null,
  elapsed_days integer not null,
  scheduled_days integer not null,
  duration_ms integer,
  reviewed_at timestamptz not null default clock_timestamp()
);

-- ---------------------------------------------------------------------
-- Tutor
-- ---------------------------------------------------------------------

create table public.tutor_conversations (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  subject_id uuid references public.subjects (id) on delete set null,
  title text not null default 'Nova conversa',
  source_mode text not null default 'materiais' check (source_mode in ('materiais', 'materiais_e_externas')),
  material_ids uuid[] not null default '{}',
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.tutor_messages (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null default auth.uid() references auth.users (id) on delete cascade,
  conversation_id uuid not null references public.tutor_conversations (id) on delete cascade,
  role text not null check (role in ('user', 'assistant')),
  content text not null,
  citations jsonb, -- trechos de materiais e links externos usados
  input_tokens integer,
  output_tokens integer,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------
-- Histórico de alterações (versão anterior de linhas editadas/excluídas)
-- ---------------------------------------------------------------------

create table public.change_history (
  id bigint generated always as identity primary key,
  user_id uuid not null references auth.users (id) on delete cascade,
  table_name text not null,
  row_id uuid not null,
  operation text not null check (operation in ('UPDATE', 'DELETE')),
  old_row jsonb not null,
  changed_at timestamptz not null default now()
);

create or replace function public.record_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.change_history (user_id, table_name, row_id, operation, old_row)
  values (old.user_id, tg_table_name, old.id, tg_op, to_jsonb(old));
  return coalesce(new, old);
end;
$$;

-- ---------------------------------------------------------------------
-- Gatilhos, índices e segurança (RLS)
-- ---------------------------------------------------------------------

do $$
declare
  t text;
begin
  -- updated_at automático
  foreach t in array array[
    'profiles', 'programs', 'terms', 'subjects', 'teachers', 'units', 'lessons', 'materials',
    'assessments', 'calendar_events', 'study_goals', 'ai_settings', 'ai_jobs', 'handouts',
    'handout_annotations', 'questions', 'exams', 'error_notes', 'decks', 'flashcards',
    'tutor_conversations'
  ] loop
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute function public.set_updated_at()', t);
  end loop;

  -- histórico de alterações nos conteúdos principais
  foreach t in array array[
    'programs', 'terms', 'subjects', 'units', 'lessons', 'materials', 'assessments',
    'questions', 'flashcards', 'decks', 'handouts'
  ] loop
    execute format(
      'create trigger record_change after update or delete on public.%I for each row execute function public.record_change()', t);
  end loop;

  -- RLS: cada pessoa só lê e altera as próprias linhas
  foreach t in array array[
    'programs', 'terms', 'subjects', 'teachers', 'subject_teachers', 'units', 'lessons',
    'materials', 'material_chunks', 'tags', 'material_tags', 'assessments', 'calendar_events',
    'study_goals', 'study_sessions', 'activity_log', 'study_prompts', 'ai_settings', 'ai_jobs',
    'ai_job_steps', 'handouts', 'handout_versions', 'handout_sections', 'handout_annotations',
    'handout_bookmarks', 'questions', 'exams', 'exam_items', 'question_attempts', 'error_notes',
    'decks', 'flashcards', 'card_states', 'review_logs', 'tutor_conversations', 'tutor_messages'
  ] loop
    execute format('alter table public.%I enable row level security', t);
    execute format(
      'create policy "dono acessa" on public.%I for all to authenticated
         using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id)', t);
    execute format('create index on public.%I (user_id)', t);
  end loop;
end;
$$;

alter table public.profiles enable row level security;
create policy "dono acessa perfil" on public.profiles for all to authenticated
  using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

-- Histórico: só leitura pelo dono (a gravação é feita pelo gatilho).
alter table public.change_history enable row level security;
create policy "dono lê histórico" on public.change_history for select to authenticated
  using ((select auth.uid()) = user_id);

-- Índices de navegação e busca
create index on public.terms (program_id);
create index on public.subjects (term_id);
create index on public.units (subject_id);
create index on public.lessons (subject_id, lesson_date);
create index on public.materials (subject_id);
create index on public.materials (lesson_id);
create index on public.materials using gin (search);
create index on public.material_chunks (material_id);
create index on public.material_chunks using gin (search);
create index on public.assessments (subject_id, due_at);
create index on public.calendar_events (user_id, starts_at);
create index on public.study_sessions (user_id, started_at);
create index on public.activity_log (user_id, created_at desc);
create index on public.ai_job_steps (job_id, position);
create index on public.handout_versions (handout_id, version desc);
create index on public.handout_versions using gin (search);
create index on public.questions (subject_id, topic);
create index on public.questions using gin (search);
create index on public.question_attempts (question_id, answered_at desc);
create index on public.exam_items (exam_id, position);
create index on public.flashcards (deck_id);
create index on public.flashcards using gin (search);
create index on public.card_states (user_id, due);
create index on public.review_logs (card_id, reviewed_at desc);
create index on public.tutor_messages (conversation_id, created_at);

-- ---------------------------------------------------------------------
-- Armazenamento de arquivos (bucket privado)
-- Os arquivos ficam em "<user_id>/..." e só o dono acessa.
-- ---------------------------------------------------------------------

insert into storage.buckets (id, name, public, file_size_limit)
values ('materiais', 'materiais', false, null)
on conflict (id) do nothing;

create policy "dono lê arquivos" on storage.objects for select to authenticated
  using (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "dono envia arquivos" on storage.objects for insert to authenticated
  with check (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "dono altera arquivos" on storage.objects for update to authenticated
  using (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "dono exclui arquivos" on storage.objects for delete to authenticated
  using (bucket_id = 'materiais' and (storage.foldername(name))[1] = (select auth.uid())::text);
