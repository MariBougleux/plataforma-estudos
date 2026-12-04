-- Teste de isolamento entre usuários (RLS), gatilhos, busca e caderno de erros.
-- Executado por scripts/test-db.sh num banco descartável.
grant select, insert, update, delete on all tables in schema public to authenticated;
grant select, insert, update, delete on storage.objects to authenticated;
grant usage on all sequences in schema public to authenticated;
insert into auth.users (id, raw_user_meta_data) values
  ('11111111-1111-1111-1111-111111111111', '{"display_name":"Ana"}'),
  ('22222222-2222-2222-2222-222222222222', '{}');
\echo '-- perfis criados automaticamente:'
select display_name, platform_name from public.profiles order by id;

-- Usuário A
set role authenticated;
set request.jwt.claim.sub = '11111111-1111-1111-1111-111111111111';
insert into programs (id, name) values ('aaaaaaaa-0000-0000-0000-000000000001', 'Enfermagem');
insert into terms (id, program_id, name) values ('aaaaaaaa-0000-0000-0000-000000000002', 'aaaaaaaa-0000-0000-0000-000000000001', '1º semestre');
insert into subjects (id, term_id, name) values ('aaaaaaaa-0000-0000-0000-000000000003', 'aaaaaaaa-0000-0000-0000-000000000002', 'Fisiologia');
insert into questions (id, subject_id, topic, stem, options, correct_option) values
  ('aaaaaaaa-0000-0000-0000-000000000004', 'aaaaaaaa-0000-0000-0000-000000000003', 'Hipertensão',
   'Qual é a classificação da pressão arterial?', '[{"key":"A","text":"x"},{"key":"B","text":"y"}]', 'A');
insert into question_attempts (question_id, selected_option, is_correct) values
  ('aaaaaaaa-0000-0000-0000-000000000004', 'B', false),
  ('aaaaaaaa-0000-0000-0000-000000000004', 'A', true);
update subjects set name = 'Fisiologia Humana' where id = 'aaaaaaaa-0000-0000-0000-000000000003';
insert into storage.objects (bucket_id, name) values ('materiais', '11111111-1111-1111-1111-111111111111/m1/aula.pdf');
\echo '-- A: caderno de erros (tentativas, erros, última opção errada, último resultado):'
select attempts, wrong_attempts, last_wrong_option, last_result from error_notebook;
\echo '-- A: busca sem acento encontra "hipertensão" e "classificação":'
select count(*) from questions where search @@ websearch_to_tsquery('portuguese', public.f_unaccent('hipertensao classificacao'));
\echo '-- A: histórico guardou o nome antigo:'
select table_name, operation, old_row->>'name' from change_history;

-- Usuário B
set request.jwt.claim.sub = '22222222-2222-2222-2222-222222222222';
\echo '-- B não vê nada de A (programas, questões, histórico, arquivos):'
select (select count(*) from programs) p, (select count(*) from questions) q, (select count(*) from change_history) h, (select count(*) from storage.objects) o, (select count(*) from profiles) perfis;
\echo '-- B tentando gravar com o user_id de A deve falhar:'
\set ON_ERROR_STOP 0
insert into programs (user_id, name) values ('11111111-1111-1111-1111-111111111111', 'invasão');
insert into storage.objects (bucket_id, name) values ('materiais', '11111111-1111-1111-1111-111111111111/x.pdf');
update programs set name = 'alterado' where id = 'aaaaaaaa-0000-0000-0000-000000000001';
\set ON_ERROR_STOP 1
reset role;
\echo '-- nome do programa de A continua intacto:'
select name from programs;
