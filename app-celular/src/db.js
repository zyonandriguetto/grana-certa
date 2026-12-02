// Acesso ao Supabase do GranaCerta (mesmas tabelas que o site Spring Boot usa).
import { createClient } from '@supabase/supabase-js';

const URL = 'https://wckwbkjpsvfylpnximgc.supabase.co';
// Chave publicável: pode ficar no app; o acesso é controlado pelo RLS (supabase/acesso-app.sql).
const CHAVE = 'sb_publishable_eR2dUSqdKftTiun8x_JwMA_cE6HSFJx';

export const sb = createClient(URL, CHAVE, { auth: { persistSession: false } });

function ok({ data, error }) {
  if (error) {
    const e = new Error(error.message || 'Erro no banco');
    e.code = error.code;
    throw e;
  }
  return data;
}

// ---------- leitura ----------
export const db = {
  usuarios: async () => ok(await sb.from('usuarios').select('*').order('nome')),
  usuario: async (id) => ok(await sb.from('usuarios').select('*').eq('id', id).single()),
  licoes: async () => ok(await sb.from('licoes').select('*').order('ordem').order('id')),
  perguntas: async (licaoId) => ok(await sb.from('perguntas').select('*').eq('licao_id', licaoId).order('id')),
  categorias: async () => ok(await sb.from('categorias').select('*').order('id')),
  tentativas: async (usuarioId) => {
    let q = sb.from('tentativas').select('*');
    if (usuarioId) q = q.eq('usuario_id', usuarioId);
    return ok(await q.order('data_hora', { ascending: false }));
  },
  transacoes: async (usuarioId) =>
    ok(await sb.from('transacoes').select('*').eq('usuario_id', usuarioId)
      .order('data', { ascending: false }).order('id', { ascending: false })),
  metas: async (usuarioId) => ok(await sb.from('metas').select('*').eq('usuario_id', usuarioId).order('prazo')),

  // ---------- escrita ----------
  criarUsuario: async (u) => ok(await sb.from('usuarios').insert(u).select().single()),
  editarUsuario: async (id, u) => ok(await sb.from('usuarios').update(u).eq('id', id).select().single()),
  apagarUsuario: async (id) => {
    // mesma ordem que o JPA usa no site: filhos primeiro
    ok(await sb.from('tentativas').delete().eq('usuario_id', id));
    ok(await sb.from('transacoes').delete().eq('usuario_id', id));
    ok(await sb.from('metas').delete().eq('usuario_id', id));
    ok(await sb.from('usuarios').delete().eq('id', id));
  },
  salvarTentativa: async (t) => ok(await sb.from('tentativas').insert(t).select().single()),
  criarTransacao: async (t) => ok(await sb.from('transacoes').insert(t).select().single()),
  apagarTransacao: async (id) => ok(await sb.from('transacoes').delete().eq('id', id)),
  criarMeta: async (m) => ok(await sb.from('metas').insert(m).select().single()),
  editarMeta: async (id, m) => ok(await sb.from('metas').update(m).eq('id', id)),
  apagarMeta: async (id) => {
    // no site, apagar a meta mantém as transações e só tira o vínculo
    ok(await sb.from('transacoes').update({ meta_id: null }).eq('meta_id', id));
    ok(await sb.from('metas').delete().eq('id', id));
  },
};

/** Ranking: soma dos pontos de todas as tentativas (10 por acerto + 20 se gabaritar). */
export function pontos(t) {
  return t.acertos * 10 + (t.acertos === t.total_perguntas && t.total_perguntas > 0 ? 20 : 0);
}
