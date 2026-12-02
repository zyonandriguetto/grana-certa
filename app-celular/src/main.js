import 'bootstrap-icons/font/bootstrap-icons.css';
import './style.css';
import { App } from '@capacitor/app';
import { db, pontos } from './db.js';

// ================= utilidades =================
const $app = document.getElementById('app');
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const brl = (v) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const hoje = () => new Date().toLocaleDateString('sv-SE'); // AAAA-MM-DD no fuso local
const dataBR = (d) => (d ? d.slice(0, 10).split('-').reverse().join('/') : '');
const icone = (bi, fallback = 'bi-book') => (/^bi-[a-z0-9-]+$/.test(bi || '') ? bi : fallback);
const AVATARES = ['🙂', '😎', '🤓', '🦊', '🐼', '🐯', '🦁', '🐸', '🐙', '🚀', '⚡', '🎧', '🎮', '🌟', '🍀', '👾'];
const EMOJIS_META = ['🎯', '💻', '📱', '🎓', '✈️', '🎸', '🚗', '🏠', '🎮', '🛟', '🎟️', '👟'];

function toast(msg, tipo = 'ok') {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.className = 'show ' + tipo;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.className = ''), 2600);
}

function erroAmigavel(e) {
  if (e?.code === '42501') return 'O banco ainda não liberou o app. Rode o arquivo supabase/acesso-app.sql no Supabase.';
  if (/fetch|network|Failed/i.test(e?.message || '')) return 'Sem internet. Confira a conexão e tente de novo.';
  if (e?.code === '23505') return 'Já existe um jogador com esse e-mail.';
  return e?.message || 'Algo deu errado.';
}

async function tentar(fn) {
  try {
    return await fn();
  } catch (e) {
    console.error(e);
    toast(erroAmigavel(e), 'erro');
    throw e;
  }
}

function carregando(txt = 'Carregando...') {
  $app.innerHTML = `<div class="tela centro"><div class="moeda-gira">💰</div><p class="suave">${esc(txt)}</p></div>`;
}

// ================= estado =================
const estado = {
  jogador: null,
  aba: 'trilha',
  cache: {},
};
const salvo = localStorage.getItem('gc_jogador');

// ================= navegação =================
const ABAS = [
  ['trilha', 'bi-map', 'Trilha'],
  ['grana', 'bi-wallet2', 'Grana'],
  ['metas', 'bi-flag', 'Metas'],
  ['ranking', 'bi-trophy', 'Ranking'],
  ['mais', 'bi-grid', 'Mais'],
];

function barraAbas() {
  return `<nav class="abas">${ABAS.map(([id, ic, nome]) =>
    `<button class="aba ${estado.aba === id ? 'ativa' : ''}" data-aba="${id}"><i class="bi ${ic}"></i><span>${nome}</span></button>`).join('')}</nav>`;
}

function topo(titulo, extra = '') {
  const j = estado.jogador;
  return `<header class="topo">
    <div class="topo-linha">
      <button class="jogador-chip" data-acao="trocar"><span class="avatar">${esc(j.avatar || '🙂')}</span><span>${esc(j.nome.split(' ')[0])}</span></button>
      <div class="xp"><i class="bi bi-coin"></i> <strong id="pts">${estado.cache.pontos ?? 0}</strong> pts</div>
    </div>
    <h1>${titulo}</h1>${extra}
  </header>`;
}

function render(html) {
  $app.innerHTML = `<div class="tela com-abas">${html}</div>${barraAbas()}`;
  $app.querySelectorAll('[data-aba]').forEach((b) => b.addEventListener('click', () => irPara(b.dataset.aba)));
  $app.querySelector('[data-acao="trocar"]')?.addEventListener('click', telaEscolherJogador);
  window.scrollTo(0, 0);
}

function irPara(aba) {
  estado.aba = aba;
  ({ trilha: telaTrilha, grana: telaGrana, metas: telaMetas, ranking: telaRanking, mais: telaMais })[aba]();
}

async function atualizarPontos() {
  const ts = await db.tentativas(estado.jogador.id);
  estado.cache.tentativas = ts;
  estado.cache.pontos = ts.reduce((s, t) => s + pontos(t), 0);
  return ts;
}

// ================= escolher / criar jogador =================
async function telaEscolherJogador() {
  carregando('Buscando jogadores...');
  let usuarios;
  try {
    usuarios = await db.usuarios();
  } catch (e) {
    $app.innerHTML = `<div class="tela centro">
      <div class="logo-grande">💸</div><h1>GranaCerta</h1>
      <p class="aviso erro">${esc(erroAmigavel(e))}</p>
      <button class="btn" id="denovo"><i class="bi bi-arrow-repeat"></i> Tentar de novo</button></div>`;
    document.getElementById('denovo').onclick = telaEscolherJogador;
    return;
  }
  $app.innerHTML = `<div class="tela inicio">
    <div class="logo-grande">💸</div>
    <h1 class="titulo-jogo">GranaCerta</h1>
    <p class="suave">O jogo da educação financeira. Quem é você?</p>
    <div class="lista-jogadores">
      ${usuarios.map((u) => `<button class="jogador" data-id="${u.id}">
        <span class="avatar grande">${esc(u.avatar || '🙂')}</span>
        <span class="nome">${esc(u.nome)}</span><i class="bi bi-chevron-right"></i></button>`).join('')}
    </div>
    <button class="btn" id="novo"><i class="bi bi-person-plus"></i> Novo jogador</button>
  </div>`;
  $app.querySelectorAll('.jogador').forEach((b) => b.addEventListener('click', () => {
    estado.jogador = usuarios.find((u) => String(u.id) === b.dataset.id);
    localStorage.setItem('gc_jogador', estado.jogador.id);
    estado.cache = {};
    irPara('trilha');
  }));
  document.getElementById('novo').onclick = () => telaFormJogador();
}

function telaFormJogador(u = null) {
  const v = u || { nome: '', email: '', data_nascimento: '', renda_mensal: '', avatar: '🙂' };
  $app.innerHTML = `<div class="tela">
    <button class="voltar" id="voltar"><i class="bi bi-arrow-left"></i> Voltar</button>
    <h1>${u ? 'Editar jogador' : 'Novo jogador'}</h1>
    <form id="f" class="form">
      <label>Escolha seu avatar</label>
      <div class="grade-emojis">${AVATARES.map((a) => `<button type="button" class="emoji ${a === v.avatar ? 'sel' : ''}" data-e="${a}">${a}</button>`).join('')}</div>
      <label for="nome">Nome</label><input id="nome" required maxlength="100" value="${esc(v.nome)}">
      <label for="email">E-mail</label><input id="email" type="email" required value="${esc(v.email)}">
      <label for="nasc">Data de nascimento</label><input id="nasc" type="date" required max="${hoje()}" value="${esc(v.data_nascimento)}">
      <label for="renda">Renda ou mesada por mês (R$)</label><input id="renda" type="number" min="0" step="0.01" inputmode="decimal" required value="${esc(v.renda_mensal)}">
      <button class="btn grande" type="submit"><i class="bi bi-check2-circle"></i> ${u ? 'Salvar' : 'Começar a jogar'}</button>
      ${u ? '<button class="btn perigo" type="button" id="apagar"><i class="bi bi-trash"></i> Apagar jogador</button>' : ''}
    </form></div>`;
  let avatar = v.avatar || '🙂';
  $app.querySelectorAll('.emoji').forEach((b) => b.addEventListener('click', () => {
    $app.querySelectorAll('.emoji').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    avatar = b.dataset.e;
  }));
  document.getElementById('voltar').onclick = () => (u ? irPara('mais') : telaEscolherJogador());
  document.getElementById('f').onsubmit = async (ev) => {
    ev.preventDefault();
    const dados = {
      nome: nome.value.trim(),
      email: email.value.trim().toLowerCase(),
      data_nascimento: nasc.value,
      renda_mensal: Number(renda.value),
      avatar,
    };
    const salvo = await tentar(() => (u ? db.editarUsuario(u.id, dados) : db.criarUsuario({ ...dados, criado_em: hoje() })));
    estado.jogador = salvo;
    localStorage.setItem('gc_jogador', salvo.id);
    estado.cache = {};
    toast(u ? 'Jogador atualizado!' : `Bem-vindo, ${salvo.nome.split(' ')[0]}!`);
    irPara(u ? 'mais' : 'trilha');
  };
  if (u) {
    document.getElementById('apagar').onclick = async () => {
      if (!confirm(`Apagar ${u.nome} e todos os dados dele (gastos, metas e quizzes)? Não dá para desfazer.`)) return;
      await tentar(() => db.apagarUsuario(u.id));
      localStorage.removeItem('gc_jogador');
      estado.jogador = null;
      toast('Jogador apagado.');
      telaEscolherJogador();
    };
  }
}

// ================= trilha (mapa de fases) =================
function estrelas(pct) {
  if (pct == null) return 0;
  if (pct === 100) return 3;
  if (pct >= 60) return 2;
  return pct > 0 ? 1 : 0;
}

async function telaTrilha() {
  carregando();
  const [licoes, ts] = await Promise.all([tentar(db.licoes), tentar(atualizarPontos)]);
  estado.cache.licoes = licoes;
  const melhor = {};
  ts.forEach((t) => {
    const p = Math.round((t.acertos * 100) / t.total_perguntas);
    melhor[t.licao_id] = Math.max(melhor[t.licao_id] ?? -1, p);
  });
  // fase libera quando a anterior teve pelo menos 60% (2 estrelas)
  let liberada = true;
  const fases = licoes.map((l, i) => {
    const st = estrelas(melhor[l.id]);
    const f = { l, i, st, aberta: liberada, feita: melhor[l.id] != null };
    liberada = liberada && st >= 2;
    return f;
  });
  const concluidas = fases.filter((f) => f.st >= 2).length;
  const totalEstrelas = fases.reduce((s, f) => s + f.st, 0);

  render(`${topo('Trilha do dinheiro', `<div class="progresso-trilha">
      <div class="barra"><div style="width:${licoes.length ? (concluidas / licoes.length) * 100 : 0}%"></div></div>
      <span>${concluidas}/${licoes.length} fases · ⭐ ${totalEstrelas}/${licoes.length * 3}</span></div>`)}
    <div class="mapa">
      ${fases.map((f) => `<button class="fase ${f.aberta ? '' : 'trancada'} ${f.st >= 2 ? 'feita' : ''} lado-${f.i % 2 ? 'dir' : 'esq'}" data-id="${f.l.id}" ${f.aberta ? '' : 'disabled'}>
          <span class="no"><i class="bi ${f.aberta ? icone(f.l.icone) : 'bi-lock-fill'}"></i></span>
          <span class="info"><small>Fase ${f.i + 1} · ${esc(rotuloNivel(f.l.nivel))}</small>
            <strong>${esc(f.l.titulo)}</strong>
            <span class="stars">${[1, 2, 3].map((n) => `<i class="bi ${n <= f.st ? 'bi-star-fill' : 'bi-star'}"></i>`).join('')}</span></span>
        </button>`).join('')}
      ${licoes.length ? '<div class="fim-trilha">🏁 Complete todas as fases com 2 estrelas ou mais!</div>' : '<p class="suave centro">Nenhuma lição cadastrada ainda.</p>'}
    </div>`);
  $app.querySelectorAll('.fase:not(.trancada)').forEach((b) => b.addEventListener('click', () => telaLicao(Number(b.dataset.id))));
}

const rotuloNivel = (n) => ({ INICIANTE: 'Iniciante', INTERMEDIARIO: 'Intermediário', AVANCADO: 'Avançado' }[n] || n);

function telaLicao(id) {
  const l = estado.cache.licoes.find((x) => x.id === id);
  const paragrafos = (l.conteudo || '').split(/\r?\n\s*\r?\n/);
  $app.innerHTML = `<div class="tela">
    <button class="voltar" id="voltar"><i class="bi bi-arrow-left"></i> Trilha</button>
    <div class="licao-capa"><i class="bi ${icone(l.icone)}"></i><small>${esc(l.tema)} · ${esc(rotuloNivel(l.nivel))}</small><h1>${esc(l.titulo)}</h1><p>${esc(l.resumo)}</p></div>
    <article class="conteudo">${paragrafos.map((p) => `<p>${esc(p)}</p>`).join('')}</article>
    ${l.fonte ? `<p class="fonte"><i class="bi bi-bank"></i> Fonte: ${esc(l.fonte)}</p>` : ''}
    <button class="btn grande fixo" id="jogar"><i class="bi bi-controller"></i> Jogar o quiz</button>
  </div>`;
  document.getElementById('voltar').onclick = () => irPara('trilha');
  document.getElementById('jogar').onclick = () => jogarQuiz(l);
}

// ================= quiz =================
async function jogarQuiz(licao) {
  carregando('Preparando o quiz...');
  const perguntas = await tentar(() => db.perguntas(licao.id));
  if (!perguntas.length) {
    toast('Essa lição ainda não tem perguntas.', 'erro');
    return telaLicao(licao.id);
  }
  let i = 0;
  let acertos = 0;
  let combo = 0;
  const respostas = [];

  const mostrar = () => {
    const p = perguntas[i];
    const alts = { A: p.alternativaa, B: p.alternativab, C: p.alternativac, D: p.alternativad };
    $app.innerHTML = `<div class="tela quiz">
      <div class="quiz-topo">
        <button class="fechar" id="sair" aria-label="Sair do quiz"><i class="bi bi-x-lg"></i></button>
        <div class="barra"><div style="width:${(i / perguntas.length) * 100}%"></div></div>
        <span class="combo ${combo >= 2 ? 'on' : ''}">🔥 ${combo}</span>
      </div>
      <small class="suave">Pergunta ${i + 1} de ${perguntas.length}</small>
      <h2 class="enunciado">${esc(p.enunciado)}</h2>
      <div class="alternativas">${Object.entries(alts).map(([k, v]) =>
        `<button class="alt" data-k="${k}"><span class="letra">${k}</span><span>${esc(v)}</span></button>`).join('')}</div>
      <div id="feedback"></div>
    </div>`;
    document.getElementById('sair').onclick = () => {
      if (confirm('Sair do quiz? O progresso desta rodada não será salvo.')) telaLicao(licao.id);
    };
    $app.querySelectorAll('.alt').forEach((b) => b.addEventListener('click', () => responder(b.dataset.k, p)));
  };

  const responder = (k, p) => {
    const certa = (p.correta || '').toUpperCase();
    const acertou = k === certa;
    respostas.push({ p, k, acertou });
    if (acertou) { acertos++; combo++; } else combo = 0;
    $app.querySelectorAll('.alt').forEach((b) => {
      b.disabled = true;
      if (b.dataset.k === certa) b.classList.add('certa');
      else if (b.dataset.k === k) b.classList.add('errada');
    });
    navigator.vibrate?.(acertou ? 30 : [60, 40, 60]);
    const ultima = i === perguntas.length - 1;
    document.getElementById('feedback').innerHTML = `<div class="feedback ${acertou ? 'ok' : 'nao'}">
      <strong>${acertou ? (combo >= 3 ? `Combo x${combo}! 🔥` : 'Acertou! +10') : 'Errou!'}</strong>
      ${p.explicacao ? `<p><i class="bi bi-lightbulb"></i> ${esc(p.explicacao)}</p>` : ''}
      <button class="btn grande" id="prox">${ultima ? 'Ver resultado' : 'Próxima'} <i class="bi bi-arrow-right"></i></button></div>`;
    document.getElementById('prox').onclick = () => {
      if (ultima) return finalizar();
      i++;
      mostrar();
    };
  };

  const finalizar = async () => {
    carregando('Salvando sua pontuação...');
    const agora = new Date();
    const local = new Date(agora.getTime() - agora.getTimezoneOffset() * 60000).toISOString().slice(0, 16) + ':00';
    const t = await tentar(() => db.salvarTentativa({
      usuario_id: estado.jogador.id, licao_id: licao.id,
      acertos, total_perguntas: perguntas.length, data_hora: local,
    }));
    await atualizarPontos();
    const pct = Math.round((acertos * 100) / perguntas.length);
    const st = estrelas(pct);
    const idx = estado.cache.licoes.findIndex((l) => l.id === licao.id);
    const proxima = st >= 2 ? estado.cache.licoes[idx + 1] : null;
    $app.innerHTML = `<div class="tela resultado">
      <div class="trofeu">${pct === 100 ? '🏆' : pct >= 60 ? '🎉' : '📚'}</div>
      <h1>${pct === 100 ? 'Gabaritou!' : pct >= 60 ? 'Mandou bem!' : 'Bora revisar?'}</h1>
      <div class="stars grande">${[1, 2, 3].map((n) => `<i class="bi ${n <= st ? 'bi-star-fill' : 'bi-star'}" style="animation-delay:${n * 0.2}s"></i>`).join('')}</div>
      <div class="placar">
        <div><strong>${pct}%</strong><small>acertos</small></div>
        <div><strong class="verde">+${pontos(t)}</strong><small>pontos</small></div>
        <div><strong>${estado.cache.pontos}</strong><small>total</small></div>
      </div>
      ${pct < 60 ? '<p class="suave">Faça 60% ou mais para liberar a próxima fase.</p>' : ''}
      <div class="botoes">
        ${proxima ? `<button class="btn grande" id="prox"><i class="bi bi-unlock"></i> Próxima fase</button>` : ''}
        <button class="btn secundario" id="denovo"><i class="bi bi-arrow-repeat"></i> Jogar de novo</button>
        <button class="btn secundario" id="trilha"><i class="bi bi-map"></i> Voltar à trilha</button>
      </div>
      <h2 class="h-sec">Correção</h2>
      ${respostas.map(({ p, k, acertou }, n) => `<div class="card correcao ${acertou ? 'ok' : 'nao'}">
        <small>Pergunta ${n + 1} · ${acertou ? 'Acertou' : 'Errou'}</small><strong>${esc(p.enunciado)}</strong>
        ${acertou ? '' : `<p>Você marcou <b>${k}</b>. Certa: <b>${esc(p.correta)}</b>) ${esc({ A: p.alternativaa, B: p.alternativab, C: p.alternativac, D: p.alternativad }[p.correta])}</p>`}
        ${p.explicacao ? `<p class="suave"><i class="bi bi-lightbulb"></i> ${esc(p.explicacao)}</p>` : ''}</div>`).join('')}
    </div>`;
    document.getElementById('prox')?.addEventListener('click', () => telaLicao(proxima.id));
    document.getElementById('denovo').onclick = () => jogarQuiz(licao);
    document.getElementById('trilha').onclick = () => irPara('trilha');
  };

  mostrar();
}

// ================= grana (painel financeiro) =================
let mesGrana = hoje().slice(0, 7);

function nomeMes(ym) {
  const [a, m] = ym.split('-').map(Number);
  const s = new Date(a, m - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
function somarMes(ym, d) {
  const [a, m] = ym.split('-').map(Number);
  const dt = new Date(a, m - 1 + d, 1);
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`;
}

function calcularPainel(transacoes, categorias, metas, renda) {
  const cat = Object.fromEntries(categorias.map((c) => [c.id, c]));
  const doMes = transacoes.filter((t) => t.data.slice(0, 7) === mesGrana);
  const ehReceita = (t) => cat[t.categoria_id]?.tipo === 'RECEITA';
  const soma = (l) => l.reduce((s, t) => s + Number(t.valor), 0);
  const receitas = soma(doMes.filter(ehReceita));
  const saidas = doMes.filter((t) => !ehReceita(t));
  const despesas = soma(saidas);
  const impulsivas = soma(saidas.filter((t) => t.impulsiva));
  const base = receitas > 0 ? receitas : Number(renda || 0);
  const pct = (p, tot) => (tot > 0 ? Math.round((p * 100) / tot) : 0);
  const regra = [['NECESSIDADE', 'Necessidades', 50], ['DESEJO', 'Desejos', 30], ['POUPANCA', 'Poupança', 20]].map(([c, nome, ideal]) => {
    const v = soma(saidas.filter((t) => cat[t.categoria_id]?.classificacao === c));
    const atual = pct(v, base);
    return { c, nome, ideal, v, atual, dentro: c === 'POUPANCA' ? atual >= ideal : atual <= ideal };
  });
  // mesma conta do site (PainelService.calcularScore)
  let score = 50;
  if (receitas > 0 || despesas > 0) {
    score = 0;
    if (receitas >= despesas) score += 30;
    regra.forEach((r) => r.dentro && (score += 15));
    const imp = pct(impulsivas, despesas > 0 ? despesas : 1);
    score += imp <= 10 ? 15 : imp <= 25 ? 7 : 0;
    if (metas.some((m) => valorMeta(m, transacoes) < Number(m.valor_alvo))) score += 10;
    score = Math.min(score, 100);
  }
  const rotulo = score >= 80 ? 'Excelente' : score >= 60 ? 'No caminho certo' : score >= 40 ? 'Atenção' : 'Hora de reorganizar';
  return { doMes, receitas, despesas, saldo: receitas - despesas, impulsivas, regra, score, rotulo, cat };
}

const valorMeta = (m, transacoes) => transacoes.filter((t) => t.meta_id === m.id).reduce((s, t) => s + Number(t.valor), 0);

async function telaGrana() {
  carregando();
  const j = estado.jogador;
  const [transacoes, categorias, metas] = await Promise.all([
    tentar(() => db.transacoes(j.id)), tentar(db.categorias), tentar(() => db.metas(j.id)),
  ]);
  estado.cache.categorias = categorias;
  estado.cache.metas = metas;
  const P = calcularPainel(transacoes, categorias, metas, j.renda_mensal);
  const cor = P.score >= 80 ? 'var(--verde)' : P.score >= 60 ? 'var(--roxo-claro)' : P.score >= 40 ? 'var(--amarelo)' : 'var(--vermelho)';

  render(`${topo('Minha grana')}
    <div class="mes-nav">
      <button data-m="-1" aria-label="Mês anterior"><i class="bi bi-chevron-left"></i></button>
      <strong>${nomeMes(mesGrana)}</strong>
      <button data-m="1" aria-label="Próximo mês"><i class="bi bi-chevron-right"></i></button>
    </div>
    <div class="card score">
      <div class="anel" style="--p:${P.score};--c:${cor}"><span>${P.score}</span></div>
      <div><small class="suave">Saúde financeira</small><h2>${P.rotulo}</h2>
      <p class="suave">Saldo do mês: <b class="${P.saldo < 0 ? 'vermelho' : 'verde'}">${brl(P.saldo)}</b></p></div>
    </div>
    <div class="trio">
      <div class="card mini"><small>Entrou</small><strong class="verde">${brl(P.receitas)}</strong></div>
      <div class="card mini"><small>Saiu</small><strong class="vermelho">${brl(P.despesas)}</strong></div>
      <div class="card mini"><small>Impulso</small><strong class="amarelo-t">${brl(P.impulsivas)}</strong></div>
    </div>
    <h2 class="h-sec">Regra 50-30-20</h2>
    <div class="card">${P.regra.map((r) => `<div class="regra">
      <div class="regra-linha"><span>${r.nome}</span><span class="${r.dentro ? 'verde' : 'vermelho'}">${r.atual}% <small class="suave">/ ${r.c === 'POUPANCA' ? 'mín.' : 'máx.'} ${r.ideal}%</small></span></div>
      <div class="barra"><div class="${r.dentro ? 'ok' : 'nao'}" style="width:${Math.min(r.atual, 100)}%"></div><i style="left:${r.ideal}%"></i></div></div>`).join('')}</div>
    <div class="h-sec-linha"><h2 class="h-sec">Movimentações</h2>
      <button class="btn pequeno" id="nova"><i class="bi bi-plus-lg"></i> Lançar</button></div>
    <div class="lista">${P.doMes.length ? P.doMes.map((t) => {
      const c = P.cat[t.categoria_id] || {};
      const rec = c.tipo === 'RECEITA';
      return `<div class="item">
        <span class="ic" style="background:${esc(c.cor || '#6c5ce7')}"><i class="bi ${icone(c.icone, 'bi-tag')}"></i></span>
        <div class="txt"><strong>${esc(t.descricao)}</strong><small>${esc(c.nome || '')} · ${dataBR(t.data)}${t.impulsiva ? ' · ⚡ impulso' : ''}${t.meta_id ? ' · 🎯 meta' : ''}</small></div>
        <span class="valor ${rec ? 'verde' : 'vermelho'}">${rec ? '+' : '−'}${brl(t.valor)}</span>
        <button class="lixo" data-del="${t.id}" aria-label="Apagar"><i class="bi bi-trash3"></i></button></div>`;
    }).join('') : '<p class="suave centro vazio">Nada lançado neste mês.</p>'}</div>`);

  $app.querySelectorAll('[data-m]').forEach((b) => b.addEventListener('click', () => { mesGrana = somarMes(mesGrana, Number(b.dataset.m)); telaGrana(); }));
  document.getElementById('nova').onclick = () => telaNovaTransacao();
  $app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Apagar esta movimentação?')) return;
    await tentar(() => db.apagarTransacao(Number(b.dataset.del)));
    toast('Movimentação apagada.');
    telaGrana();
  }));
}

function telaNovaTransacao(metaId = null) {
  const cats = estado.cache.categorias;
  const metas = estado.cache.metas || [];
  let tipo = metaId ? 'DESPESA' : 'DESPESA';
  const desenhar = () => {
    const lista = cats.filter((c) => c.tipo === tipo);
    const poup = cats.find((c) => c.classificacao === 'POUPANCA');
    $app.innerHTML = `<div class="tela">
      <button class="voltar" id="voltar"><i class="bi bi-arrow-left"></i> Voltar</button>
      <h1>${metaId ? 'Depositar na meta' : 'Nova movimentação'}</h1>
      <form id="f" class="form">
        ${metaId ? '' : `<div class="alternar">
          <button type="button" data-t="DESPESA" class="${tipo === 'DESPESA' ? 'sel' : ''}"><i class="bi bi-arrow-up-right"></i> Gastei</button>
          <button type="button" data-t="RECEITA" class="${tipo === 'RECEITA' ? 'sel' : ''}"><i class="bi bi-arrow-down-left"></i> Recebi</button></div>`}
        <label for="valor">Valor (R$)</label><input id="valor" type="number" min="0.01" step="0.01" inputmode="decimal" required autofocus>
        <label for="desc">Descrição</label><input id="desc" maxlength="120" required value="${metaId ? 'Depósito na meta' : ''}">
        <label>Categoria</label>
        <div class="grade-cats">${lista.map((c) => `<button type="button" class="cat ${metaId && poup && c.id === poup.id ? 'sel' : ''}" data-c="${c.id}">
          <span class="ic" style="background:${esc(c.cor || '#6c5ce7')}"><i class="bi ${icone(c.icone, 'bi-tag')}"></i></span><span>${esc(c.nome)}</span></button>`).join('')}</div>
        <label for="data">Data</label><input id="data" type="date" required value="${hoje()}">
        ${tipo === 'DESPESA' ? `<label for="meta">Guardar numa meta? (opcional)</label>
          <select id="meta"><option value="">Não</option>${metas.map((m) => `<option value="${m.id}" ${m.id === metaId ? 'selected' : ''}>${esc(m.emoji || '🎯')} ${esc(m.titulo)}</option>`).join('')}</select>
          <label class="check"><input type="checkbox" id="imp"> ⚡ Foi compra por impulso</label>` : ''}
        <button class="btn grande" type="submit"><i class="bi bi-check2-circle"></i> Salvar</button>
      </form></div>`;
    let catSel = metaId && poup ? poup.id : null;
    $app.querySelectorAll('[data-t]').forEach((b) => b.addEventListener('click', () => { tipo = b.dataset.t; desenhar(); }));
    $app.querySelectorAll('.cat').forEach((b) => b.addEventListener('click', () => {
      $app.querySelectorAll('.cat').forEach((x) => x.classList.remove('sel'));
      b.classList.add('sel');
      catSel = Number(b.dataset.c);
    }));
    document.getElementById('voltar').onclick = () => irPara(metaId ? 'metas' : 'grana');
    document.getElementById('f').onsubmit = async (ev) => {
      ev.preventDefault();
      if (!catSel) return toast('Escolha uma categoria.', 'erro');
      const metaEl = document.getElementById('meta');
      await tentar(() => db.criarTransacao({
        usuario_id: estado.jogador.id,
        categoria_id: catSel,
        valor: Number(valor.value),
        descricao: desc.value.trim(),
        data: data.value,
        impulsiva: !!document.getElementById('imp')?.checked,
        meta_id: metaEl && metaEl.value ? Number(metaEl.value) : null,
      }));
      toast('Lançado! 💾');
      mesGrana = data.value.slice(0, 7);
      irPara(metaId ? 'metas' : 'grana');
    };
  };
  desenhar();
}

// ================= metas =================
async function telaMetas() {
  carregando();
  const j = estado.jogador;
  const [metas, transacoes, categorias] = await Promise.all([tentar(() => db.metas(j.id)), tentar(() => db.transacoes(j.id)), tentar(db.categorias)]);
  estado.cache.metas = metas;
  estado.cache.categorias = categorias;
  render(`${topo('Minhas metas')}
    <div class="lista-metas">${metas.length ? metas.map((m) => {
      const atual = valorMeta(m, transacoes);
      const alvo = Number(m.valor_alvo);
      const pct = Math.min(100, Math.floor((atual * 100) / alvo));
      const falta = Math.max(0, alvo - atual);
      const hojeD = new Date(hoje());
      const prazo = new Date(m.prazo);
      const meses = Math.max(1, (prazo.getFullYear() - hojeD.getFullYear()) * 12 + prazo.getMonth() - hojeD.getMonth());
      const dias = Math.round((prazo - hojeD) / 86400000);
      return `<div class="card meta ${pct >= 100 ? 'concluida' : ''}">
        <div class="meta-topo"><span class="meta-emoji">${esc(m.emoji || '🎯')}</span>
          <div class="txt"><strong>${esc(m.titulo)}</strong><small>${m.descricao ? esc(m.descricao) + ' · ' : ''}até ${dataBR(m.prazo)}</small></div>
          <button class="lixo" data-del="${m.id}" aria-label="Apagar meta"><i class="bi bi-trash3"></i></button></div>
        <div class="barra grossa"><div style="width:${pct}%"></div></div>
        <div class="meta-nums"><span><b>${brl(atual)}</b> de ${brl(alvo)}</span><b>${pct}%</b></div>
        ${pct >= 100 ? '<p class="verde"><b>🏆 Meta batida!</b></p>' : `<p class="suave">Guarde <b>${brl(falta / meses)}</b> por mês · ${dias >= 0 ? `${dias} dias restantes` : 'prazo vencido'}</p>
        <button class="btn pequeno" data-dep="${m.id}"><i class="bi bi-piggy-bank"></i> Depositar</button>`}
      </div>`;
    }).join('') : '<p class="suave centro vazio">Você ainda não tem metas. Quem escreve um objetivo com valor e prazo tem muito mais chance de alcançar!</p>'}</div>
    <button class="btn grande" id="nova"><i class="bi bi-flag"></i> Nova meta</button>`);
  document.getElementById('nova').onclick = telaNovaMeta;
  $app.querySelectorAll('[data-dep]').forEach((b) => b.addEventListener('click', () => telaNovaTransacao(Number(b.dataset.dep))));
  $app.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
    if (!confirm('Apagar esta meta? Os depósitos continuam nas movimentações.')) return;
    await tentar(() => db.apagarMeta(Number(b.dataset.del)));
    toast('Meta apagada.');
    telaMetas();
  }));
}

function telaNovaMeta() {
  $app.innerHTML = `<div class="tela">
    <button class="voltar" id="voltar"><i class="bi bi-arrow-left"></i> Voltar</button>
    <h1>Nova meta</h1>
    <form id="f" class="form">
      <label>Ícone</label>
      <div class="grade-emojis">${EMOJIS_META.map((e, n) => `<button type="button" class="emoji ${n === 0 ? 'sel' : ''}" data-e="${e}">${e}</button>`).join('')}</div>
      <label for="tit">Nome da meta</label><input id="tit" maxlength="80" required placeholder="Ex.: Notebook para a faculdade">
      <label for="desc">Descrição (opcional)</label><input id="desc" maxlength="255">
      <label for="alvo">Valor (R$)</label><input id="alvo" type="number" min="0.01" step="0.01" inputmode="decimal" required>
      <label for="prazo">Prazo</label><input id="prazo" type="date" required min="${hoje()}">
      <button class="btn grande" type="submit"><i class="bi bi-check2-circle"></i> Criar meta</button>
    </form></div>`;
  let emoji = EMOJIS_META[0];
  $app.querySelectorAll('.emoji').forEach((b) => b.addEventListener('click', () => {
    $app.querySelectorAll('.emoji').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    emoji = b.dataset.e;
  }));
  document.getElementById('voltar').onclick = () => irPara('metas');
  document.getElementById('f').onsubmit = async (ev) => {
    ev.preventDefault();
    await tentar(() => db.criarMeta({
      usuario_id: estado.jogador.id, titulo: tit.value.trim(), descricao: desc.value.trim() || null,
      valor_alvo: Number(alvo.value), prazo: prazo.value, emoji,
    }));
    toast('Meta criada! 🎯');
    irPara('metas');
  };
}

// ================= ranking =================
async function telaRanking() {
  carregando();
  const [usuarios, ts] = await Promise.all([tentar(db.usuarios), tentar(() => db.tentativas())]);
  const pts = {};
  const quizzes = {};
  ts.forEach((t) => { pts[t.usuario_id] = (pts[t.usuario_id] || 0) + pontos(t); quizzes[t.usuario_id] = (quizzes[t.usuario_id] || 0) + 1; });
  const lista = usuarios.map((u) => ({ u, p: pts[u.id] || 0, q: quizzes[u.id] || 0 })).sort((a, b) => b.p - a.p);
  estado.cache.pontos = pts[estado.jogador.id] || 0;
  const pod = lista.slice(0, 3);
  const ordemPodio = [pod[1], pod[0], pod[2]].filter(Boolean);
  render(`${topo('Ranking')}
    <div class="podio">${ordemPodio.map((x) => {
      const pos = lista.indexOf(x) + 1;
      return `<div class="degrau d${pos}"><span class="avatar grande">${esc(x.u.avatar || '🙂')}</span><strong>${esc(x.u.nome.split(' ')[0])}</strong><small>${x.p} pts</small><div class="bloco">${['🥇', '🥈', '🥉'][pos - 1]}</div></div>`;
    }).join('')}</div>
    <div class="lista">${lista.map((x, n) => `<div class="item ${x.u.id === estado.jogador.id ? 'eu' : ''}">
      <span class="pos">${n + 1}º</span><span class="avatar">${esc(x.u.avatar || '🙂')}</span>
      <div class="txt"><strong>${esc(x.u.nome)}</strong><small>${x.q} quiz${x.q === 1 ? '' : 'zes'}</small></div>
      <span class="valor">${x.p} pts</span></div>`).join('')}</div>`);
}

// ================= mais: simuladores e perfil =================
function telaMais() {
  render(`${topo('Mais')}
    <div class="menu">
      <button class="card opc" data-s="juros"><i class="bi bi-graph-up-arrow verde"></i><div><strong>Juros compostos</strong><small>Veja o dinheiro trabalhar a seu favor</small></div></button>
      <button class="card opc" data-s="rotativo"><i class="bi bi-credit-card vermelho"></i><div><strong>Rotativo do cartão</strong><small>A dívida que cresce sozinha (teto da Lei 14.690)</small></div></button>
      <button class="card opc" data-s="parcelado"><i class="bi bi-cart-check amarelo-t"></i><div><strong>À vista x parcelado</strong><small>Descubra o juro escondido no "sem juros"</small></div></button>
      <button class="card opc" id="perfil"><i class="bi bi-person-gear"></i><div><strong>Editar meu jogador</strong><small>Nome, avatar, renda</small></div></button>
      <button class="card opc" id="trocar"><i class="bi bi-people"></i><div><strong>Trocar de jogador</strong><small>Jogar com outra pessoa</small></div></button>
    </div>
    <p class="suave centro pequeno-txt">Simuladores e lições com fins educativos, não são recomendação de investimento. Conteúdo inspirado no material do Banco Central (Meu BC).</p>`);
  $app.querySelectorAll('[data-s]').forEach((b) => b.addEventListener('click', () => telaSimulador(b.dataset.s)));
  document.getElementById('perfil').onclick = () => telaFormJogador(estado.jogador);
  document.getElementById('trocar').onclick = telaEscolherJogador;
}

const SIMS = {
  juros: {
    titulo: 'Juros compostos',
    campos: [['inicial', 'Valor inicial (R$)', 100], ['mensal', 'Depósito por mês (R$)', 50], ['taxa', 'Rendimento ao mês (%)', 0.8], ['meses', 'Meses', 24]],
    calc: ({ inicial, mensal, taxa, meses }) => {
      const i = taxa / 100;
      let saldo = inicial, investido = inicial;
      for (let m = 0; m < meses; m++) { saldo = saldo * (1 + i) + mensal; investido += mensal; }
      return `<div class="placar"><div><strong>${brl(investido)}</strong><small>você guardou</small></div>
        <div><strong class="verde">${brl(saldo)}</strong><small>vai ter</small></div>
        <div><strong class="verde">+${brl(saldo - investido)}</strong><small>de juros</small></div></div>
        <p class="suave">Os juros rendem sobre os juros. Quanto mais cedo começar, maior a bola de neve.</p>`;
    },
  },
  rotativo: {
    titulo: 'Rotativo do cartão',
    campos: [['divida', 'Fatura não paga (R$)', 500], ['taxa', 'Juros do rotativo ao mês (%)', 12], ['meses', 'Meses sem pagar', 12]],
    calc: ({ divida, taxa, meses }) => {
      const i = taxa / 100;
      const sem = divida * Math.pow(1 + i, meses);
      const com = Math.min(sem, divida * 2);
      const anual = (Math.pow(1 + i, 12) - 1) * 100;
      return `<div class="placar"><div><strong class="vermelho">${brl(sem)}</strong><small>sem limite</small></div>
        <div><strong class="amarelo-t">${brl(com)}</strong><small>com o teto da lei</small></div>
        <div><strong class="vermelho">${anual.toFixed(0)}%</strong><small>ao ano</small></div></div>
        <p class="suave">Desde 2024 (Lei 14.690/2023), juros e encargos do rotativo não podem passar de 100% da dívida original. Mesmo assim, a dívida pode dobrar!</p>`;
    },
  },
  parcelado: {
    titulo: 'À vista x parcelado',
    campos: [['preco', 'Preço cheio (R$)', 1200], ['desc', 'Desconto à vista (%)', 10], ['parcelas', 'Parcelas "sem juros"', 10], ['rend', 'Rendimento ao mês se guardar (%)', 0.8]],
    calc: ({ preco, desc, parcelas, rend }) => {
      const vista = preco * (1 - desc / 100);
      const parcela = preco / parcelas;
      let taxa = 0;
      if (parcela * parcelas > vista + 1e-9) {
        let lo = 0, hi = 1;
        for (let k = 0; k < 200; k++) { const mid = (lo + hi) / 2; const v = parcela * (1 - Math.pow(1 + mid, -parcelas)) / mid; if (v > vista) lo = mid; else hi = mid; }
        taxa = ((lo + hi) / 2) * 100;
      }
      const melhorVista = taxa > rend;
      return `<div class="placar"><div><strong>${brl(vista)}</strong><small>à vista</small></div>
        <div><strong>${parcelas}x ${brl(parcela)}</strong><small>parcelado</small></div>
        <div><strong class="${melhorVista ? 'vermelho' : 'verde'}">${taxa.toFixed(2)}%</strong><small>juro escondido/mês</small></div></div>
        <p class="aviso ${melhorVista ? 'erro' : 'ok'}">${melhorVista ? `💡 Melhor pagar à vista: o juro escondido (${taxa.toFixed(2)}% a.m.) é maior que o rendimento (${rend}% a.m.).` : '💡 Parcelar compensa: deixando o dinheiro rendendo, você ganha mais do que o desconto.'}</p>`;
    },
  },
};

function telaSimulador(id) {
  const s = SIMS[id];
  $app.innerHTML = `<div class="tela">
    <button class="voltar" id="voltar"><i class="bi bi-arrow-left"></i> Voltar</button>
    <h1>${s.titulo}</h1>
    <form id="f" class="form">${s.campos.map(([k, rot, v]) => `<label for="${k}">${rot}</label><input id="${k}" type="number" step="any" min="0" inputmode="decimal" value="${v}" required>`).join('')}</form>
    <div class="card" id="res"></div></div>`;
  const calcular = () => {
    const vals = Object.fromEntries(s.campos.map(([k]) => [k, Number(document.getElementById(k).value) || 0]));
    if (vals.meses !== undefined) vals.meses = Math.min(600, Math.max(0, Math.round(vals.meses)));
    if (vals.parcelas !== undefined) vals.parcelas = Math.max(1, Math.round(vals.parcelas));
    document.getElementById('res').innerHTML = s.calc(vals);
  };
  document.getElementById('f').addEventListener('input', calcular);
  document.getElementById('f').onsubmit = (e) => e.preventDefault();
  document.getElementById('voltar').onclick = () => irPara('mais');
  calcular();
}

// ================= início =================
async function iniciar() {
  if (salvo) {
    carregando('Entrando...');
    try {
      estado.jogador = await db.usuario(Number(salvo));
      return irPara('trilha');
    } catch {
      localStorage.removeItem('gc_jogador');
    }
  }
  telaEscolherJogador();
}

// botão "voltar" do Android: volta para a trilha; na trilha, fecha o app
App.addListener('backButton', () => {
  const naTrilha = estado.aba === 'trilha' && document.querySelector('.mapa');
  if (!estado.jogador || naTrilha) App.exitApp();
  else irPara('trilha');
}).catch(() => {});
iniciar();
