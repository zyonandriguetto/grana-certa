-- Libera o app de celular (chave anon) a usar as tabelas criadas pelo Spring Boot.
-- O site conecta como "postgres" e não é afetado pelo RLS.
-- Conteúdo (lições, perguntas, categorias): o app só lê.
-- Dados do jogador (usuários, transações, metas, tentativas): o app lê e grava.
do $$
declare t text;
begin
  foreach t in array array['categorias','licoes','perguntas','usuarios','transacoes','metas','tentativas'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('grant select on public.%I to anon', t);
    execute format('drop policy if exists app_ler on public.%I', t);
    execute format('create policy app_ler on public.%I for select to anon using (true)', t);
  end loop;
  foreach t in array array['usuarios','transacoes','metas','tentativas'] loop
    execute format('grant insert, update, delete on public.%I to anon', t);
    execute format('drop policy if exists app_gravar on public.%I', t);
    execute format('drop policy if exists app_alterar on public.%I', t);
    execute format('drop policy if exists app_apagar on public.%I', t);
    execute format('create policy app_gravar on public.%I for insert to anon with check (true)', t);
    execute format('create policy app_alterar on public.%I for update to anon using (true) with check (true)', t);
    execute format('create policy app_apagar on public.%I for delete to anon using (true)', t);
  end loop;
end $$;
