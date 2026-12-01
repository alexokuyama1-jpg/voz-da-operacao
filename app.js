/* ============================================================
   VOZ DA OPERAÇÃO — app.js
   Toda persistência passa por DB (db.js).
   ============================================================ */
'use strict';

/* ══════════ CONSTANTES ══════════ */
const H = 3600000, DAY = 86400000;
const CDS = ['CD Carambeí', 'CD Curitiba', 'CD Londrina'];
const REGIONAL = 'Regional';               // abrange todos os CDs
const CD_OPTIONS = [REGIONAL, ...CDS];     // usado nos cadastros
/* O prazo agora é escolhido em horas no cadastro do tema.
   A etiqueta de urgência deriva do prazo: quanto menor, mais urgente. */
const SLA_OPCOES = [24, 48, 72, 96];
const SLA = {
  24: { label: 'Urgente', tone: 'red',    badge: 'badge-red',    color: '#dc2626' },
  48: { label: 'Alta',    tone: 'orange', badge: 'badge-orange', color: '#ea580c' },
  72: { label: 'Média',   tone: 'amber',  badge: 'badge-amber',  color: '#d97706' },
  96: { label: 'Baixa',   tone: 'green',  badge: 'badge-green',  color: '#16a34a' },
};
const slaInfo = h => SLA[h] || SLA[72];

/* Compatibilidade com registros antigos, que guardavam só a criticidade. */
/* Mapa legado: temas antigos guardavam só a criticidade.
   Quanto maior a criticidade, MENOR o prazo. */
const CRIT = {
  baixa: { label: 'Baixa', hours: 96, tone: 'green',  badge: 'badge-green',  color: '#16a34a' },
  media: { label: 'Média', hours: 72, tone: 'amber',  badge: 'badge-amber',  color: '#d97706' },
  alta:  { label: 'Alta',  hours: 48, tone: 'red',    badge: 'badge-red',    color: '#dc2626' },
};
/* Prazo efetivo de um tema. */
const temaSla = t => (t && t.sla_hours) || (t && CRIT[t.criticality] ? CRIT[t.criticality].hours : 72);
/* bolinha colorida no lugar do emoji de semáforo */
const dot = tone => `<span class="dot dot-${tone}"></span>`;
const SCALE = ['Excelente', 'Bom', 'Regular', 'Ruim', 'Péssimo'];
const SCALE_VAL = [5, 4, 3, 2, 1];
const ROLE_LABEL = { gerente: 'Gerente', coordenador: 'Coordenador', supervisor: 'Supervisor', admin: 'Administrador' };
const ROLE_HELP = {
  gerente:     'Vê os indicadores de <strong>todos os CDs</strong>, mas não conclui tratativas.',
  coordenador: 'Trata os pontos de atenção <strong>do seu CD</strong> e acompanha os indicadores.',
  supervisor:  'Trata apenas os pontos <strong>atribuídos a ele</strong> pelos temas que coordena.',
  admin:       'Configura o sistema, transfere responsáveis e exclui pontos. <strong>Não conclui tratativas.</strong>',
};
const SHIFTS = ['1º Turno', '2º Turno', '3º Turno', 'Intermediário', 'Adm'];

/* ══════════ ÍCONES ══════════ */
/* Conjunto SVG em traço fino, igual ao usado no hub.
   Substitui os emojis, que renderizam diferente em cada aparelho. */
const ICONS = {
  megafone:   '<path d="m3 11 18-5v12L3 14v-3z"/><path d="M11.6 16.8a3 3 0 1 1-5.8-1.6"/>',
  raio:       '<polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/>',
  check:      '<polyline points="20 6 9 17 4 12"/>',
  checkBox:   '<path d="M9 11l3 3L22 4"/><path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11"/>',
  doc:        '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/>',
  urna:       '<path d="m9 12 2 2 4-4"/><path d="M5 7a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v12H5V7Z"/><path d="M22 19H2"/>',
  trofeu:     '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
  calendario: '<rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>',
  qr:         '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM18 18h3v3h-3z"/>',
  engrenagem: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.6a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>',
  casa:       '<path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/>',
  lapis:      '<path d="M12 20h9"/><path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/>',
  lista:      '<line x1="8" y1="6" x2="21" y2="6"/><line x1="8" y1="12" x2="21" y2="12"/><line x1="8" y1="18" x2="21" y2="18"/><line x1="3" y1="6" x2="3.01" y2="6"/><line x1="3" y1="12" x2="3.01" y2="12"/><line x1="3" y1="18" x2="3.01" y2="18"/>',
  grafico:    '<line x1="18" y1="20" x2="18" y2="10"/><line x1="12" y1="20" x2="12" y2="4"/><line x1="6" y1="20" x2="6" y2="14"/>',
  alerta:     '<path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
  relogio:    '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
  usuario:    '<path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
  usuarios:   '<path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  sair:       '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/>',
  download:   '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/>',
  impressora: '<polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/>',
  lixeira:    '<polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
  troca:      '<polyline points="17 1 21 5 17 9"/><path d="M3 11V9a4 4 0 0 1 4-4h14"/><polyline points="7 23 3 19 7 15"/><path d="M21 13v2a4 4 0 0 1-4 4H3"/>',
  mais:       '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
  seta:       '<polyline points="9 18 15 12 9 6"/>',
  setaEsq:    '<polyline points="15 18 9 12 15 6"/>',
  cadeado:    '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  chave:      '<circle cx="7.5" cy="15.5" r="4.5"/><path d="m10.7 12.3 8.5-8.5"/><path d="m16 5 3 3"/><path d="m19.5 6.5 2.5-2.5-2-2"/>',
  local:      '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>',
  email:      '<path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>',
  imagem:     '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
  upload:     '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
  filtro:     '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
  busca:      '<circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
  info:       '<circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/>',
  globo:      '<circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/>',
  ferramenta: '<path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>',
  escudo:     '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
  caixa:      '<path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
  lampada:    '<path d="M9 18h6"/><path d="M10 22h4"/><path d="M15.1 14a5 5 0 1 0-6.2 0c.6.5 1.1 1.2 1.1 2h4c0-.8.5-1.5 1.1-2Z"/>',
  vassoura:   '<path d="M19 8l-7 7"/><path d="m14 3 7 7"/><path d="M5 21c0-3 2-5 4-6l6-6 3 3-6 6c-1 2-3 4-6 4H5z"/>',
  caminhao:   '<rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/>',
  martelo:    '<path d="m15 12-8.5 8.5a2.12 2.12 0 1 1-3-3L12 9"/><path d="M17.64 15 22 10.64"/><path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91"/>',
  termometro: '<path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z"/>',
  moeda:      '<circle cx="12" cy="12" r="10"/><path d="M12 6v12"/><path d="M15 9.5a2.5 2.5 0 0 0-2.5-1.5h-1a2 2 0 0 0 0 4h1a2 2 0 0 1 0 4h-1A2.5 2.5 0 0 1 9 14.5"/>',
  predio:     '<rect x="4" y="2" width="16" height="20" rx="2"/><path d="M9 22v-4h6v4"/><path d="M8 6h.01M16 6h.01M8 10h.01M16 10h.01M8 14h.01M16 14h.01"/>',
  balao:      '<path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8z"/>',
  subindo:    '<polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/>',
  descendo:   '<polyline points="23 18 13.5 8.5 8.5 13.5 1 6"/><polyline points="17 18 23 18 23 12"/>',
  fechar:     '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
  salvar:     '<path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/>',
};

/* ico('raio')  ·  ico('raio', 18)  ·  ico('raio', 18, '#dc2626') */
function ico(nome, tam, cor) {
  const p = ICONS[nome];
  if (!p) return '';
  const t = tam || 16;
  return `<svg class="ic" width="${t}" height="${t}" viewBox="0 0 24 24" fill="none" ` +
         `stroke="${cor || 'currentColor'}" stroke-width="2" stroke-linecap="round" ` +
         `stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
}

/* Temas antigos guardam emoji no banco. Este mapa converte para
   o ícone equivalente sem precisar migrar os dados. */
const EMOJI_ICO = {
  '\u{1F9F9}': 'vassoura',  '\u{1F4E6}': 'caixa',      '\u{1F527}': 'ferramenta',
  '\u{1F6E1}': 'escudo',    '\u{1F528}': 'martelo',    '\u{1F4E2}': 'megafone',
  '\u{1F69B}': 'caminhao',  '\u{1F4CB}': 'lista',      '\u{1F4CC}': 'local',
  '\u{1F3E2}': 'predio',    '\u{1F465}': 'usuarios',   '\u{1F4B0}': 'moeda',
  '\u{1F4C5}': 'calendario','\u{26A1}':  'raio',       '\u{1F4DD}': 'doc',
  '\u{1F5F3}': 'urna',      '\u{1F3C6}': 'trofeu',     '\u{1F399}': 'megafone',
  '\u{1F321}': 'termometro','\u{1F4AC}': 'balao',      '\u{2705}':  'check',
  '\u{1F512}': 'cadeado',   '\u{1F4CA}': 'grafico',    '\u{1F464}': 'usuario',
  '\u{1F4A1}': 'lampada',   '\u{1F4E7}': 'email',      '\u{23F0}':  'relogio',
  '\u{1F6A8}': 'alerta',    '\u{26A0}':  'alerta',     '\u{1F4F1}': 'qr',
};
/* Temas antigos guardam emoji no banco; o mapa acima converte para o
   ícone equivalente sem precisar migrar os dados. O seletor de variação
   (U+FE0F) é removido antes da busca. */
function temaIco(icone, tam, cor) {
  const limpo = String(icone || '').replace(/\uFE0F/g, '');
  const nome = EMOJI_ICO[limpo] || (ICONS[limpo] ? limpo : null);
  if (nome) return ico(nome, tam, cor);
  return `<span class="ic-emoji">${esc(icone || '')}</span>`;
}

/* Ícones disponíveis no editor de temas. */
const ICO_TEMA = [
  ['vassoura','Limpeza'], ['caixa','Organização'], ['ferramenta','Equipamentos'],
  ['escudo','Segurança'], ['martelo','Manutenção'], ['megafone','Comunicação'],
  ['caminhao','Abastecimento'], ['termometro','Temperatura'], ['predio','Estrutura'],
  ['usuarios','Pessoas'], ['moeda','Custos'], ['calendario','Escala'],
  ['relogio','Prazos'], ['doc','Documentos'], ['qr','Tecnologia'],
  ['local','Local'], ['lista','Geral'], ['alerta','Riscos'],
  ['lampada','Ideias'],
];

/* ══════════ CACHE EM MEMÓRIA ══════════ */
const M = {
  profiles: [], employees: [], candidates: [], elections: [], votes: [],
  occurrences: [], survey_rounds: [], survey_responses: [], survey_participations: [],
  log_themes: [], survey_theme_versions: [], notify_emails: [],
  qr_codes: [], exclusion_log: [], settings: {},
  tallies: {}, participation: {},
};

/* ══════════ ESTADO DE SESSÃO ══════════ */
const S = {
  page: 'home',
  cd: CDS[0],
  dashCd: REGIONAL,
  pontosCd: null,
  user: null,
  filter: 'todos',
  timer: null,
  // wizard ponto
  pEmp: null, pTheme: null,
  // wizard pesquisa
  sSel: [], sActive: [], sStep: 0, sAnswers: {}, sRound: null, sEmp: null,
  // wizard voto
  vEmp: null, vCand: null, vElection: null,
  // pendências de modal
  conn: { online: false, error: null },
  _tratarId: null, _exclId: null, _cancelVoteId: null, _reassignId: null, _delOccId: null,
  _editUser: null, _editEmp: null,
  // rascunhos de edição
  draftLogThemes: null, draftSurvThemes: null,
};

/* ══════════ HELPERS ══════════ */
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const initials = n => String(n || '?').trim().split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase();
const byId = (arr, id) => arr.find(x => x.id === id) || null;
const uniq = a => [...new Set(a)];

/* O Supabase devolve datas como texto ISO; o modo local usa números.
   toMs() aceita os dois e sempre devolve milissegundos. */
function toMs(v) {
  if (v == null || v === '') return 0;
  if (typeof v === 'number') return v;
  const n = Date.parse(v);
  return isNaN(n) ? 0 : n;
}
const elapsed = o => Date.now() - toMs(o.created_at);

/* Prazo vigente: o original, ou o novo prazo se houve prorrogação. */
/* Um mesmo assunto existe nos três CDs, cada um com seu id.
   Agrupar por id faz "Limpeza" aparecer três vezes na visão
   Regional — e discordar do PDF, que sempre agrupou por nome. */
const rotuloTema = o => (byId(M.log_themes, o.theme_id) || { label: '—' }).label;

function agruparPorTema(lista, comIcone) {
  return uniq(lista.map(rotuloTema)).map(label => {
    const all = lista.filter(o => rotuloTema(o) === label);
    const d = all.filter(o => o.status === 'done').length;
    const e = all.filter(o => o.status === 'open' && remaining(o) <= 0).length;
    const r = { label, total: all.length, done: d, expired: e,
                pct: all.length ? Math.round(d / all.length * 100) : 0 };
    if (comIcone) {
      const t = M.log_themes.find(x => x.label === label);
      r.icon = t ? t.icon : '';
      r.cds = uniq(all.map(o => o.cd)).length;
    }
    return r;
  }).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));
}

function prazoDe(o) {
  if (o.deadline_at) return toMs(o.deadline_at);
  return toMs(o.created_at) + (o.sla_hours || 72) * H;
}
const prorrogado = o => (o.extension_count || 0) > 0;
const remaining = o => prazoDe(o) - Date.now();

function fmtTimer(ms) {
  if (!(ms > 0)) return '00:00:00';
  // prazos prorrogados chegam a semanas: 287:59:59 não se lê
  if (ms >= 48 * H) {
    const d = Math.floor(ms / DAY);
    return d + 'd ' + pad(Math.floor((ms % DAY) / H)) + 'h';
  }
  return pad(Math.floor(ms / H)) + ':' + pad(Math.floor((ms % H) / 60000)) + ':' + pad(Math.floor((ms % 60000) / 1000));
}
function fmtDate(ts) {
  const d = new Date(toMs(ts));
  return d.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' }) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
}
function fmtDateISO(iso) {
  if (!iso) return '—';
  const p = String(iso).slice(0, 10).split('-');
  return p.length === 3 ? `${p[2]}/${p[1]}/${p[0]}` : String(iso);
}
function fmtDateFull(ts) {
  return new Date(toMs(ts)).toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function quarterLabel(ts) {
  const d = new Date(toMs(ts));
  return `${d.getFullYear()}·T${Math.floor(d.getMonth() / 3) + 1}`;
}

function toast(msg, type = 'green') {
  const t = $('toast');
  const c = { green: '#0e7a45', orange: '#c47800', red: '#c01c1c', blue: '#0f5bbf' };
  t.style.background = c[type] || c.green;
  t.textContent = msg;
  t.style.display = 'block';
  clearTimeout(t._h);
  t._h = setTimeout(() => { t.style.display = 'none'; }, 3300);
}
function openModal(id) { $(id).classList.remove('hidden'); }
function closeModal(id) { $(id).classList.add('hidden'); }

/* msg entra como texto por padrão. Só quem passa ehHtml=true manda
   marcação, e esses textos são montados aqui, nunca pelo usuário. */
function confirmAction(title, msg, onOk, ehHtml) {
  $('cfm-title').innerHTML = esc(title) + ` <button class="modal-close" onclick="closeModal('modal-confirm')">${ico('fechar', 15)}</button>`;
  if (ehHtml) $('cfm-msg').innerHTML = msg; else $('cfm-msg').textContent = msg;
  const btn = $('cfm-ok');
  btn.onclick = () => { closeModal('modal-confirm'); onOk(); };
  openModal('modal-confirm');
}

function countChar(inputId, hintId, max, min, btnId) {
  const v = $(inputId).value;
  const el = $(hintId);
  el.textContent = v.length + ' / ' + max;
  const ok = v.trim().length >= (min || 0);
  el.className = 'char-hint ' + (ok ? 'ok' : 'warn');
  if (btnId) $(btnId).disabled = !ok;
}

function fillSelect(id, options, selected) {
  const el = $(id);
  if (!el) return;
  el.innerHTML = options.map(o => {
    const val = typeof o === 'string' ? o : o.value;
    const lbl = typeof o === 'string' ? o : o.label;
    return `<option value="${esc(val)}" ${val === selected ? 'selected' : ''}>${esc(lbl)}</option>`;
  }).join('');
}

/* ══════════ CARGA ══════════ */
/* O que cada perfil precisa de fato.
   O colaborador anônimo só usa os três canais — as tabelas de gestão
   voltariam vazias pela RLS, mas cada uma custa uma ida ao servidor.
   No celular, em 4G, é isso que fazia a tela demorar a abrir. */
const TABELAS_PUBLICAS = ['log_themes', 'elections', 'candidates',
                          'survey_rounds', 'survey_theme_versions'];
const TABELAS_GESTAO   = ['profiles', 'employees', 'votes', 'occurrences',
                          'survey_responses', 'survey_participations',
                          'notify_emails', 'qr_codes', 'exclusion_log'];

async function loadAll({ completo = true } = {}) {
  const t = completo ? [...TABELAS_PUBLICAS, ...TABELAS_GESTAO] : [...TABELAS_PUBLICAS];
  // em paralelo: antes eram 15 requisições em fila, uma esperando a outra
  const [dados, temas, conf] = await Promise.all([
    Promise.all(t.map(k => DB.select(k).then(r => [k, r]).catch(() => [k, []]))),
    // Online, os temas vêm de uma view que já traz o nome do coordenador.
    DB.online ? DB.select('v_log_themes').catch(() => []) : Promise.resolve([]),
    DB.select('app_settings').catch(() => []),
  ]);
  dados.forEach(([k, r]) => { M[k] = r; });
  if (!completo) TABELAS_GESTAO.forEach(k => { if (!M[k]) M[k] = []; });
  if (temas.length) M.log_themes = temas;
  M.settings = conf[0] || {};
  await refreshVoteCache();
}

/* Completa o que ficou de fora quando um gestor faz login. */
async function loadGestao() {
  const r = await Promise.all(
    TABELAS_GESTAO.map(k => DB.select(k).then(x => [k, x]).catch(() => [k, []])));
  r.forEach(([k, x]) => { M[k] = x; });
  await refreshVoteCache();
}

/* ══════════ CONSULTAS DE DOMÍNIO ══════════ */
const currentThemes  = cd => M.log_themes.filter(t => t.cd === cd && t.active !== false);
const currentVersion = () => M.survey_theme_versions.find(v => v.is_current) || M.survey_theme_versions[M.survey_theme_versions.length - 1];
const openElection   = cd => M.elections.find(e => e.cd === cd && e.status === 'open') || null;
const openRound      = cd => M.survey_rounds.find(r => r.cd === cd && r.status === 'open') || null;
/* Colaborador marcado como Regional (administrativo, apoio) participa
   de qualquer CD — por isso o filtro aceita o CD dele ou 'Regional'. */
const employeeByMat = (mat, cd) => M.employees.find(e =>
  e.matricula === String(mat).trim() && e.active !== false &&
  (!cd || e.cd === cd || e.cd === REGIONAL)) || null;

/* Busca a matrícula. Online usa a função lookup_employee() do banco,
   que devolve uma linha por vez — a base de colaboradores nunca é
   exposta para visitantes anônimos.

   Guarda o que já achou: apagar um dígito e digitar de novo é o
   movimento mais comum no celular, e não precisa de nova viagem. */
const _cacheMat = new Map();

async function lookupEmployee(mat, cd) {
  const chave = (cd || '*') + '|' + String(mat).trim();
  if (_cacheMat.has(chave)) return _cacheMat.get(chave);
  let r;
  if (!DB.online) {
    r = employeeByMat(mat, cd);
  } else {
    try {
      const x = await DB.rpc('lookup_employee', { p_matricula: String(mat).trim(), p_cd: cd || null });
      r = (x && x.length) ? x[0] : null;
    } catch (e) {
      // rede fora é outra coisa: devolve undefined e NÃO guarda no cache,
      // para não dizer ao colaborador que ele não está cadastrado
      return undefined;
    }
  }
  if (_cacheMat.size > 200) _cacheMat.clear();
  _cacheMat.set(chave, r);
  return r;
}

/* ---- Campo de matrícula: um único caminho para os três canais ----
   Antes cada tecla disparava a busca, e o "não achei" disparava uma
   segunda para descobrir o CD — cinco viagens para digitar 20001.
   Agora espera a digitação parar e faz uma só. */
const MAT_ESPERA = 220;   // ms de silêncio antes de ir ao servidor
const _mat = {};          // estado por campo

function campoMatricula(cfg) {
  const { campo, dica, cartao, botao, meta, guardar } = cfg;
  const est = _mat[campo] || (_mat[campo] = { t: null, seq: 0 });
  const v = $(campo).value.trim();
  const inp = $(campo), hint = $(dica), card = $(cartao);

  clearTimeout(est.t);
  guardar(null);
  $(botao).disabled = true;

  if (v.length < 3) {
    card.classList.add('hidden');
    hint.textContent = 'Digite sua matrícula'; hint.className = 'field-hint';
    inp.className = 'form-input';
    return;
  }

  const chave = (S.cd || '*') + '|' + v;
  const emCache = _cacheMat.has(chave);
  if (!emCache) {
    hint.textContent = 'Procurando...'; hint.className = 'field-hint';
    inp.className = 'form-input';
  }

  const meu = ++est.seq;
  const buscar = async () => {
    const emp = await lookupEmployee(v, S.cd);
    // chegou atrasada: outra tecla já foi digitada
    if (meu !== est.seq || $(campo).value.trim() !== v) return;

    if (emp === undefined) {          // não deu para consultar
      card.classList.remove('hidden'); card.className = 'emp-card err';
      card.innerHTML = `<div class="emp-avatar">${ico('alerta', 15)}</div><div>
        <div class="emp-name">Sem conexão</div>
        <div class="emp-meta">Não deu para conferir a matrícula agora.
          <button class="link-btn" onclick="${cfg.repetir}()">Tentar de novo</button></div></div>`;
      hint.textContent = ''; inp.className = 'form-input err';
      return;
    }

    if (!emp) {
      const outro = await lookupEmployee(v, null);
      if (meu !== est.seq || $(campo).value.trim() !== v) return;
      card.classList.remove('hidden'); card.className = 'emp-card err';
      card.innerHTML = `<div class="emp-avatar"></div><div>
        <div class="emp-name">Matrícula não encontrada</div>
        <div class="emp-meta">${outro
          ? 'Esta matrícula pertence ao ' + esc(outro.cd) + '. Troque o CD na tela inicial.'
          : 'Procure a supervisão para cadastro.'}</div></div>`;
      hint.textContent = ''; inp.className = 'form-input err';
      return;
    }

    guardar(emp);
    card.classList.remove('hidden'); card.className = 'emp-card';
    card.innerHTML = `<div class="emp-avatar">${esc(initials(emp.name))}</div><div>
      <div class="emp-name">${esc(emp.name)}</div>
      <div class="emp-meta">${esc(meta(emp))}</div></div>`;
    hint.textContent = 'Identificado'; hint.className = 'field-hint ok';
    inp.className = 'form-input ok';
    $(botao).disabled = false;
    if (cfg.depois) cfg.depois(emp);
  };

  // já em cache responde na hora; o resto espera a digitação parar
  if (emCache) buscar(); else est.t = setTimeout(buscar, MAT_ESPERA);
}

/* Enter avança assim que o nome aparece — menos um toque no celular. */
function matEnter(ev, botao) {
  if (ev.key !== 'Enter') return;
  ev.preventDefault();
  const b = $(botao);
  if (b && !b.disabled) b.click();
}

/* CD efetivo do colaborador: quem é Regional usa o CD escolhido na tela. */
function empCd(emp) {
  return (!emp || emp.cd === REGIONAL || emp.cd === 'TODOS') ? S.cd : emp.cd;
}
async function alreadyVoted(electionId, mat) {
  if (!DB.online) {
    return !!M.votes.find(x => x.election_id === electionId && x.voter_matricula === mat && x.status === 'valid');
  }
  return !!(await DB.rpc('has_voted', { p_election: electionId, p_matricula: mat }));
}
async function alreadyParticipated(roundId, mat) {
  if (!DB.online) {
    return !!M.survey_participations.find(p => p.round_id === roundId && p.matricula === mat);
  }
  return !!(await DB.rpc('has_participated', { p_round: roundId, p_matricula: mat }));
}
const validVotes     = eid => (M.participation && M.participation[eid]
  ? M.participation[eid].filter(v => v.status === 'valid')
  : M.votes.filter(v => v.election_id === eid && v.status === 'valid'));
const candidatesOf   = eid => M.candidates.filter(c => c.election_id === eid);

/* Apuração e participação vêm de views que NUNCA trazem juntas
   o eleitor e o candidato. M.tallies e M.participation são
   preenchidos por refreshVoteCache(). */
function tallyFor(eid) {
  if (M.tallies && M.tallies[eid]) return M.tallies[eid];
  const t = {};
  validVotes(eid).forEach(v => { t[v.candidate_id] = (t[v.candidate_id] || 0) + 1; });
  return t;
}
function participationOf(eid) {
  if (M.participation && M.participation[eid]) return M.participation[eid];
  return M.votes.filter(v => v.election_id === eid);
}
function electedOf(cd) {
  const closed = M.elections.filter(e => e.cd === cd && e.status === 'closed').sort((a, b) => toMs(b.closed_at) - toMs(a.closed_at))[0];
  return closed ? (closed.winners || []) : [];
}
function scopeCds() {
  if (!S.user) return CDS;
  if (S.user.cd === REGIONAL || S.user.cd === 'TODOS' || S.user.role === 'admin' || S.user.role === 'gerente') return CDS;
  return [S.user.cd];
}
/* CD ativo para novos cadastros. Em Regional, usa o primeiro do escopo. */
function currentCd() {
  return (S.dashCd === REGIONAL || S.dashCd === 'TODOS') ? scopeCds()[0] : S.dashCd;
}
function dashCds() {
  return (S.dashCd === REGIONAL || S.dashCd === 'TODOS') ? scopeCds() : [S.dashCd];
}
function visibleOccurrences() {
  let list = M.occurrences.filter(o => dashCds().includes(o.cd));
  if (S.user && S.user.role === 'supervisor') list = list.filter(o => o.supervisor_id === S.user.id);
  return list;
}
function pontosOccurrences() {
  const cd = S.pontosCd || S.cd;
  const todos = cd === REGIONAL || cd === 'TODOS';
  let list = M.occurrences.filter(o => todos ? (S.user ? scopeCds().includes(o.cd) : true) : o.cd === cd);
  // supervisor enxerga apenas o que é dele
  if (S.user && S.user.role === 'supervisor') list = list.filter(o => o.supervisor_id === S.user.id);
  return list;
}
/* Quem trata o ponto:
   · Supervisor — apenas os pontos atribuídos a ele
   · Coordenador — os pontos do seu CD
   Gerente e Administrador apenas acompanham (o admin também
   transfere e exclui, mas não conclui a tratativa). */
const canTreat = o => {
  if (!S.user || !o || o.status !== 'open') return false;
  if (S.user.role === 'supervisor')  return o.supervisor_id === S.user.id;
  if (S.user.role === 'coordenador') {
    return S.user.cd === REGIONAL || S.user.cd === 'TODOS' || S.user.cd === o.cd;
  }
  return false;
};
const isAdmin  = () => S.user && S.user.role === 'admin';

/* ══════════ NAVEGAÇÃO ══════════ */
/* O colaborador só usa Início e Registrar. Pontos e painéis
   são de quem está autenticado. */
function applyNavAccess() {
  const logado = !!S.user;
  const nl = $('nl-pontos');
  if (nl) nl.classList.toggle('hidden', !logado);
}

function goPage(id) {
  // acesso direto pela URL ou por atalho antigo cai na home
  if (id === 'pontos' && !S.user) { id = 'home'; }
  S.page = id;
  document.querySelectorAll('.page').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.nav-link').forEach(b => b.classList.remove('active'));
  $('page-' + id).classList.add('active');
  const nl = $('nl-' + id); if (nl) nl.classList.add('active');
  if (id === 'home') renderHome();
  if (id === 'registrar') renderCanal();
  if (id === 'pontos') renderPontos();
  if (id === 'gestor' && S.user) renderDash();
  applyNavAccess();
  refreshBanner();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ══════════ HOME ══════════ */
function renderHome() {
  paintConnLabel();
  $('hero-cd-label').textContent = S.cd;
  $('home-cd-picker').innerHTML = CDS.map(cd =>
    `<button class="cd-chip ${cd === S.cd ? 'active' : ''}" onclick="setCd('${esc(cd)}')">${esc(cd)}</button>`).join('');
  // ícones do bloco de ação principal
  const ai = document.querySelector('.act-ic');
  if (ai && !ai.innerHTML) ai.innerHTML = ico('lapis', 22);
  const ag = document.querySelector('.act-go');
  if (ag && !ag.innerHTML) ag.innerHTML = ico('seta', 18);
  renderStatusCards();
  renderSpokespeople();
  renderHomeHistory();
}

/* O CD normalmente vem no QR Code; o seletor fica recolhido. */
function toggleCdPicker() {
  $('home-cd-picker').classList.toggle('hidden');
}

function setCd(cd) {
  S.cd = cd;
  S.pontosCd = cd;
  $('home-cd-picker').classList.add('hidden');
  renderHome();
}

/* Dois cartões de ação: pesquisa e votação. Mostram o estado
   atual e só ficam clicáveis quando há rodada ou eleição aberta. */
function renderStatusCards() {
  const el = openElection(S.cd), rd = openRound(S.cd);
  const emps = M.employees.filter(e => e.cd === S.cd && e.active !== false).length;

  let pesquisa;
  if (rd) {
    const dias = Math.max(0, Math.ceil((toMs(rd.ends_at) - Date.now()) / DAY));
    pesquisa = `<button class="act-card" onclick="abrirCanal('pesquisa')">
      <div class="act-card-ic bg-blue">${ico('doc', 18, '#2563eb')}</div>
      <div class="act-card-t">Pesquisa</div>
      <div class="act-card-s">Aberta · ${dias} dia${dias !== 1 ? 's' : ''}</div></button>`;
  } else {
    pesquisa = `<div class="act-card off">
      <div class="act-card-ic bg-blue">${ico('doc', 18, '#94a3b8')}</div>
      <div class="act-card-t">Pesquisa</div>
      <div class="act-card-s">Fechada no momento</div></div>`;
  }

  let votacao;
  if (el) {
    const n = candidatesOf(el.id).length;
    const votos = validVotes(el.id).length;
    votacao = `<button class="act-card" onclick="abrirCanal('voto')">
      <div class="act-card-ic bg-green">${ico('urna', 18, '#16a34a')}</div>
      <div class="act-card-t">Votação</div>
      <div class="act-card-s">${n} candidato${n !== 1 ? 's' : ''}${emps ? ' · ' + Math.round(votos / emps * 100) + '% votou' : ''}</div></button>`;
  } else {
    votacao = `<div class="act-card off">
      <div class="act-card-ic bg-green">${ico('urna', 18, '#94a3b8')}</div>
      <div class="act-card-t">Votação</div>
      <div class="act-card-s">Nenhuma eleição aberta</div></div>`;
  }

  $('home-status-cards').innerHTML = pesquisa + votacao;
}

/* Atalho da home direto para o canal, pulando a tela de escolha. */
function abrirCanal(c) {
  goPage('registrar');
  setTimeout(() => startCanal(c), 60);
}

function renderSpokespeople() {
  const el = openElection(S.cd);
  const grid = $('vp-grid'), badge = $('vp-election-badge'), sub = $('vp-sub');

  if (el) {
    const cands = candidatesOf(el.id), tally = tallyFor(el.id);
    const total = Object.values(tally).reduce((a, b) => a + b, 0);
    const max = Math.max(...Object.values(tally), 1);
    badge.innerHTML = `<span class="badge badge-green">Eleição em andamento</span>`;
    sub.textContent = 'Candidatos concorrendo nesta eleição';
    sub.classList.remove('hidden');
    grid.innerHTML = cands.length ? cands.map(c => {
      const v = tally[c.id] || 0;
      return `<div class="vp-card">
        <div class="vp-avatar">${esc(initials(c.name))}</div>
        <div style="flex:1;min-width:0">
          <div class="vp-name">${esc(c.name)}</div>
          <div class="vp-meta">${esc(c.shift)} · ${esc(c.sector || '')}</div>
          <div class="vp-stat-row"><div class="vp-votes">${ico('urna',12)} ${v} voto${v !== 1 ? 's' : ''}</div>
            <div class="vp-pct">${total ? Math.round(v / total * 100) : 0}%</div></div>
          <div class="vote-bar"><div class="vote-bar-fill" style="width:${Math.round(v / max * 100)}%"></div></div>
        </div></div>`;
    }).join('') : emptyBox('usuarios', 'Nenhum candidato cadastrado', 'O gestor precisa adicionar candidatos à eleição.');
    return;
  }

  const winners = electedOf(S.cd);
  badge.innerHTML = '';
  sub.classList.add('hidden');
  grid.innerHTML = winners.length ? winners.map(w =>
    `<div class="vp-card elected">
      <div class="vp-avatar">${esc(initials(w.name))}</div>
      <div style="flex:1;min-width:0">
        <div class="vp-name">${esc(w.name)} <span class="badge badge-blue">Porta-Voz</span></div>
        <div class="vp-meta">${esc(w.shift)} · ${esc(w.sector || '')}</div>
        <div class="vp-votes">${ico('urna',12)} ${w.votes} voto${w.votes !== 1 ? 's' : ''}</div>
      </div></div>`).join('')
    : emptyBox('megafone', 'Nenhum porta-voz eleito ainda', 'Assim que uma eleição for encerrada, os eleitos aparecem aqui.');
}

function emptyBox(icon, title, sub) {
  const svg = ICONS[icon] ? ico(icon, 34) : ico('lista', 34);
  return `<div class="empty-state" style="grid-column:1/-1"><div class="ei">${svg}</div>
    <h4>${esc(title)}</h4><p class="text-muted">${esc(sub)}</p></div>`;
}

function renderHomeHistory() {
  const hist = M.elections.filter(e => e.cd === S.cd && e.status === 'closed').sort((a, b) => toMs(b.closed_at) - toMs(a.closed_at));
  const strip = $('home-hist-strip');
  if (!hist.length) { strip.classList.add('hidden'); return; }
  strip.classList.remove('hidden');
  $('home-history').innerHTML = hist.slice(0, 4).map(e => `
    <div class="hist-card">
      <div class="hist-head">
        <div><div class="hist-title">${esc(e.title)}</div>
        <div class="hist-meta">${fmtDateFull(e.created_at)} a ${fmtDateFull(e.closed_at)} · ${e.total_votes || 0} votos</div></div>
      </div>
      ${(e.winners || []).map(w => `<div class="winner-row">
        <span class="winner-medal">${ico('trofeu', 15)}</span>
        <div><div class="winner-name">${esc(w.name)}${seloDesempate(w)}</div>
        <div class="winner-meta">${esc(w.shift)} · ${w.votes} voto${w.votes !== 1 ? 's' : ''}</div>${seloDesempate(w, true)}</div>
      </div>`).join('')}
    </div>`).join('');
}

/* ══════════ REGISTRAR — canal ══════════ */
function renderCanal() {
  $('wiz-canal').classList.remove('hidden');
  ['wiz-ponto', 'wiz-pesquisa', 'wiz-voto'].forEach(i => $(i).classList.add('hidden'));
  $('wiz-canal-cd').textContent = S.cd;
  const rd = openRound(S.cd), el = openElection(S.cd);
  $('cc-survey-desc').textContent = rd
    ? `Rodada ${rd.title} aberta — ${Math.max(0, Math.ceil((toMs(rd.ends_at) - Date.now()) / DAY))} dias restantes. 100% anônima.`
    : 'Nenhuma rodada aberta no momento.';
  $('cc-vote-desc').textContent = el
    ? `${el.title} — eleja o representante do seu turno.`
    : 'Nenhuma eleição aberta no momento.';
}
function backToCanal() { renderCanal(); window.scrollTo({ top: 0, behavior: 'smooth' }); }

function startCanal(c) {
  ['wiz-canal', 'wiz-ponto', 'wiz-pesquisa', 'wiz-voto'].forEach(i => $(i).classList.add('hidden'));
  if (c === 'ponto') startPonto();
  if (c === 'pesquisa') startPesquisaFlow();
  if (c === 'voto') startVotoFlow();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

/* ══════════ PONTO DE ATENÇÃO ══════════ */
function startPonto() {
  $('wiz-ponto').classList.remove('hidden');
  S.pEmp = null; S.pTheme = null;
  ['pp-1', 'pp-2', 'pp-3', 'pp-4', 'pp-ok'].forEach(i => $(i).classList.add('hidden'));
  $('pp-1').classList.remove('hidden');
  ['pp-matricula', 'pp-subject', 'pp-local', 'pp-desc'].forEach(i => $(i).value = '');
  $('pp-emp-card').classList.add('hidden');
  $('pp2-selected').classList.add('hidden');
  $('pp1-next').disabled = true; $('pp2-next').disabled = true;
  $('pp-desc-cnt').textContent = '0 / 300';
  setTimeout(() => $('pp-matricula').focus(), 60);
  $('pp-mat-hint').textContent = 'Digite sua matrícula';
  $('pp-mat-hint').className = 'field-hint';
  $('pp-matricula').className = 'form-input';
  setPontoProgress(1);
}

function checkPontoMat() {
  campoMatricula({
    campo: 'pp-matricula', repetir: 'checkPontoMat', dica: 'pp-mat-hint', cartao: 'pp-emp-card', botao: 'pp1-next',
    meta: e => `${e.shift} · ${e.sector} · ${e.cd}` + (e.cd === REGIONAL ? ' (registrando em ' + S.cd + ')' : ''),
    guardar: e => { S.pEmp = e; },
  });
}

function setPontoProgress(cur) {
  [0, 1, 2, 3].forEach(i => {
    $('pstep-' + i).className = 'pbar-s' + (i < cur ? ' on' : '');
  });
  $('pp-step-lbl').textContent = `PASSO ${cur} DE 4`;
}

function renderPontoThemes() {
  const themes = currentThemes(S.cd);
  const g = $('log-theme-grid');
  if (!themes.length) {
    g.innerHTML = emptyBox('lista', 'Nenhum tema cadastrado', 'O administrador precisa cadastrar temas para este CD.');
    return;
  }
  g.innerHTML = themes.map(t => {
    const h = temaSla(t), c = slaInfo(h);
    const sel = S.pTheme === t.id;
    return `<button class="theme-tile ${sel ? 'sel' : ''}" onclick="selLogTheme('${t.id}')">
      ${sel ? `<span class="tt-chk">${ico('check', 11, '#fff')}</span>` : ''}
      <span class="tt-icon">${temaIco(t.icon, 20)}</span>
      <span class="tt-name">${esc(t.label)}</span>
      <span class="tt-crit t-${c.tone}">${dot(c.tone)} Prazo ${h}h</span>
    </button>`;
  }).join('');
}

/* A criticidade é fixa por tema — quem registra não escolhe o prazo. */
function selLogTheme(id) {
  S.pTheme = id;
  renderPontoThemes();
  $('pp2-next').disabled = false;
  const t = byId(M.log_themes, id);
  const h = temaSla(t), c = slaInfo(h);
  const sup = byId(M.profiles, t.supervisor_id);
  const nomeSup = sup ? sup.name : (t.supervisor_name || '');
  const box = $('pp2-selected');
  box.classList.remove('hidden');
  box.className = 'info-box ' + (t.criticality === 'alta' ? 'red' : t.criticality === 'baixa' ? 'green' : 'orange');
  box.style.marginTop = '1rem';
  box.innerHTML = `<span class="info-box-icon">${ico(t.criticality === 'alta' ? 'alerta' : 'relogio', 16)}</span>
    <div><strong>${esc(t.label)} — criticidade ${c.label.toLowerCase()}.</strong> Prazo de <strong>${c.hours} horas</strong> para tratativa.
    ${nomeSup ? 'Responsável: <strong>' + esc(nomeSup) + '</strong>.' : ''}</div>`;
}

function pontoStep(n) {
  ['pp-1', 'pp-2', 'pp-3', 'pp-4', 'pp-ok'].forEach(i => $(i).classList.add('hidden'));
  setPontoProgress(n);
  const t = byId(M.log_themes, S.pTheme);
  const hh = temaSla(t), c = slaInfo(hh);

  if (n === 2) renderPontoThemes();
  if (n === 3) {
    const sup = t ? byId(M.profiles, t.supervisor_id) : null;
    const nomeSup3 = sup ? sup.name : (t && t.supervisor_name) || '';
    $('pp3-badges').innerHTML =
      `<span class="badge badge-blue">${t ? temaIco(t.icon, 14) : ''} ${esc(t ? t.label : '')}</span>` +
      `<span class="badge ${c.badge}">${dot(c.tone)} ${c.label} · ${hh}h</span>` +
      (nomeSup3 ? `<span class="badge badge-gray">${ico('usuario',12)} ${esc(nomeSup3)}</span>` : '');
  }
  if (n === 4) {
    const sup = t ? byId(M.profiles, t.supervisor_id) : null;
    $('pp4-author').textContent = `${S.pEmp.name} (${S.pEmp.matricula})`;
    $('pp4-tema').innerHTML     = `${temaIco(t.icon, 15)} ${esc(t.label)}`;
    $('pp4-crit').innerHTML     = `${dot(c.tone)} ${c.label} — prazo de ${hh} horas <span class="text-muted">(definido pelo tema)</span>`;
    // o nome do responsável só aparece se o servidor tiver informado
    const nomeSup = sup ? `${sup.name} (${ROLE_LABEL[sup.role]})` : (t.supervisor_name || '');
    $('pp4-sup-box').classList.toggle('hidden', !nomeSup);
    $('pp4-sup').textContent    = nomeSup;
    $('pp4-subject').textContent = $('pp-subject').value.trim();
    $('pp4-desc').textContent    = $('pp-desc').value.trim();
  }
  $('pp-' + n).classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

async function submitPonto() {
  const subj = $('pp-subject').value.trim(), desc = $('pp-desc').value.trim(), local = $('pp-local').value.trim();
  if (subj.length < 5) { toast('Descreva o assunto (mín. 5 caracteres).', 'orange'); pontoStep(3); return; }
  if (desc.length < 10) { toast('Detalhe o ponto (mín. 10 caracteres).', 'orange'); pontoStep(3); return; }
  const t = byId(M.log_themes, S.pTheme);
  const horas = temaSla(t);
  let rec, novoId = null;
  try {
    if (DB.online) {
      // Prazo, prioridade e coordenador vêm do tema, definidos no servidor.
      novoId = await DB.rpc('register_occurrence', {
        p_matricula: S.pEmp.matricula, p_theme: S.pTheme,
        p_title: subj, p_description: desc, p_location: local,
      });
      rec = { cd: S.cd, title: subj };
    } else {
      rec = await DB.insert('occurrences', {
        cd: empCd(S.pEmp), theme_id: S.pTheme, title: subj, description: desc, location: local,
        author_matricula: S.pEmp.matricula, author_name: S.pEmp.name,
        author_shift: S.pEmp.shift, author_sector: S.pEmp.sector,
        criticality: t.criticality || 'media', sla_hours: horas, supervisor_id: t.supervisor_id,
        status: 'open', deadline_at: Date.now() + horas * H,
        resolved_at: null, resolved_by: null, resolution_note: null,
      });
      M.occurrences.push(rec);
      novoId = rec.id;
    }
  } catch (e) { toast(e.message, 'red'); return; }
  if (novoId) DB.notificar('novo', novoId);   // não bloqueia a tela
  const supC = byId(M.profiles, t.supervisor_id);
  const nomeC = supC ? supC.name : (t.supervisor_name || '');
  $('pp-ok-msg').innerHTML = `Prazo de <strong>${horas} horas</strong> iniciado.` +
    (nomeC ? ` Encaminhado para <strong>${esc(nomeC)}</strong>.` : '');
  ['pp-1', 'pp-2', 'pp-3', 'pp-4'].forEach(i => $(i).classList.add('hidden'));
  $('pp-ok').classList.remove('hidden');
  // o botão de acompanhar só faz sentido para quem trata os pontos
  $('pp-ok-ver').classList.toggle('hidden', !S.user);
  refreshBanner();
}

function notifyStub(evt, occ) {
  const dest = M.notify_emails.filter(e => e[evt] && (e.cd === occ.cd || e.cd === REGIONAL || e.cd === 'TODOS'));
  if (dest.length) console.log('[NOTIFICAÇÃO]', evt, '→', dest.map(d => d.address).join(', '), '|', occ.title);
}

/* ══════════ PESQUISA ══════════ */
function startPesquisaFlow() {
  $('wiz-pesquisa').classList.remove('hidden');
  const rd = openRound(S.cd);
  ['surv-closed', 'surv-id', 'surv-0', 'surv-q', 'surv-sug', 'surv-ok'].forEach(i => $(i).classList.add('hidden'));
  $('prog-pesquisa').innerHTML = '';
  if (!rd) { $('surv-closed').classList.remove('hidden'); return; }
  S.sRound = rd; S.sSel = []; S.sActive = []; S.sStep = 0; S.sAnswers = {}; S.sEmp = null;
  $('sug-input').value = ''; $('sug-char').textContent = '0 / 150';
  $('sv-matricula').value = ''; $('sv-emp-card').classList.add('hidden');
  $('sv1-next').disabled = true;
  $('sv-mat-hint').textContent = 'Digite sua matrícula'; $('sv-mat-hint').className = 'field-hint';
  $('sv-matricula').className = 'form-input';
  renderSurvThemeGrid();
  $('surv-id').classList.remove('hidden');
  buildSurvProgress();
}

function checkSurvMat() {
  campoMatricula({
    campo: 'sv-matricula', repetir: 'checkSurvMat', dica: 'sv-mat-hint', cartao: 'sv-emp-card', botao: 'sv1-next',
    meta: e => `${e.job_title || e.sector} · ${e.shift}`,
    guardar: e => { S.sEmp = e; },
  });
}
function survThemes() {
  const v = M.survey_theme_versions.find(x => x.version === S.sRound.theme_version) || currentVersion();
  return v ? v.themes : [];
}
function renderSurvThemeGrid() {
  $('surv-theme-grid').innerHTML = survThemes().map(t => {
    const sel = S.sSel.includes(t.id);
    return `<button class="theme-tile ${sel ? 'sel' : ''}" onclick="toggleSurvTheme('${t.id}')">
      ${sel ? `<span class="tt-chk">${ico('check', 11, '#fff')}</span>` : ''}
      <span class="tt-icon">${temaIco(t.icon, 20)}</span>
      <span class="tt-name">${esc(t.label)}</span>
      <span class="tt-sup">${(t.questions || []).length} perguntas</span>
    </button>`;
  }).join('');
  $('surv-start-btn').disabled = S.sSel.length === 0;
}
function toggleSurvTheme(id) {
  const i = S.sSel.indexOf(id);
  i === -1 ? S.sSel.push(id) : S.sSel.splice(i, 1);
  renderSurvThemeGrid();
}
function buildSurvProgress() {
  const total = 2 + S.sActive.length;   // identificação + temas + sugestão
  $('prog-pesquisa').innerHTML =
    `<div class="pbar">${Array.from({ length: total }, (_, i) =>
      `<div class="pbar-s ${i <= S.sStep ? 'on' : ''}"></div>`).join('')}</div>
     <div class="step-lbl">PASSO ${Math.min(S.sStep + 1, total)} DE ${total}</div>`;
}
function startPesquisa() {
  S.sActive = survThemes().filter(t => S.sSel.includes(t.id));
  S.sStep = 1; buildSurvProgress(); renderSurvQ(); showSurvStep('surv-q');
}
function renderSurvQ() {
  const t = S.sActive[S.sStep - 1];
  $('surv-q-icon').innerHTML = temaIco(t.icon, 22);
  $('surv-q-sub').textContent = `Tema ${S.sStep} de ${S.sActive.length}`;
  $('surv-q-title').textContent = t.label;
  $('surv-questions').innerHTML = (t.questions || []).map((q, qi) =>
    `<div class="card q-card">
      <div class="q-num">Pergunta ${qi + 1} de ${t.questions.length}</div>
      <div class="q-text">${esc(q)}</div>
      <div class="scale-row">${SCALE.map((sc, si) =>
        `<button class="scale-btn ${S.sAnswers[t.id + '_' + qi] === si ? 's' + si : ''}" onclick="setAns('${t.id}',${qi},${si})">${sc}</button>`).join('')}</div>
    </div>`).join('');
}
function setAns(tid, qi, si) { S.sAnswers[tid + '_' + qi] = si; renderSurvQ(); }
function survNext() {
  S.sStep++; buildSurvProgress();
  if (S.sStep > S.sActive.length) showSurvStep('surv-sug');
  else { renderSurvQ(); showSurvStep('surv-q'); }
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function survBack() {
  if (S.sStep <= 1) { S.sStep = 0; buildSurvProgress(); showSurvStep('surv-0'); return; }
  S.sStep--; buildSurvProgress();
  if (S.sStep === 0) showSurvStep('surv-0');
  else { renderSurvQ(); showSurvStep('surv-q'); }
}
function showSurvStep(id) {
  ['surv-closed', 'surv-id', 'surv-0', 'surv-q', 'surv-sug', 'surv-ok'].forEach(i => $(i).classList.add('hidden'));
  $(id).classList.remove('hidden');
}
function updateSugChar() {
  const v = $('sug-input').value, el = $('sug-char');
  el.textContent = v.length + ' / 150';
  el.className = 'char-hint ' + (v.trim().length < 20 ? 'warn' : 'ok');
  $('surv-submit').disabled = v.trim().length < 20;
}
async function submitPesquisa() {
  const suggestion = $('sug-input').value.trim();
  try {
    if (DB.online) {
      // Uma única chamada grava participação e resposta em tabelas
      // separadas, sem devolver nada que ligue as duas.
      await DB.rpc('submit_survey', {
        p_matricula: S.sEmp.matricula, p_round: S.sRound.id,
        p_answers: S.sAnswers, p_suggestion: suggestion,
      });
      M.survey_participations = await DB.select('survey_participations');
    } else {
      const part = await DB.insert('survey_participations', {
        round_id: S.sRound.id, cd: empCd(S.sEmp),
        matricula: S.sEmp.matricula, name: S.sEmp.name,
        shift: S.sEmp.shift, job_title: S.sEmp.job_title || '',
      });
      M.survey_participations.push(part);
      const rec = await DB.insert('survey_responses', {
        round_id: S.sRound.id, cd: S.cd, version: S.sRound.theme_version,
        answers: JSON.parse(JSON.stringify(S.sAnswers)), suggestion,
      });
      M.survey_responses.push(rec);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  showSurvStep('surv-ok');
}

/* ══════════ VOTAÇÃO ══════════ */
function startVotoFlow() {
  $('wiz-voto').classList.remove('hidden');
  const el = openElection(S.cd);
  ['voto-closed', 'voto-1', 'voto-2', 'voto-3', 'voto-ok'].forEach(i => $(i).classList.add('hidden'));
  if (!el) { $('voto-closed').classList.remove('hidden'); $('voto-header-sub').textContent = S.cd; return; }
  S.vElection = el; S.vEmp = null; S.vCand = null;
  $('voto-header-sub').textContent = `${el.title} · ${S.cd}`;
  $('vt-matricula').value = ''; $('vt-emp-card').classList.add('hidden');
  $('vt-admissao').value = ''; $('vt-admissao').className = 'form-input';
  $('vt-adm-group').classList.add('hidden');
  $('vt1-next').disabled = true;
  $('vt-mat-hint').textContent = 'Digite sua matrícula'; $('vt-mat-hint').className = 'field-hint';
  $('vt-matricula').className = 'form-input';
  $('voto-1').classList.remove('hidden');
}

function checkVoteMat() {
  $('vt-adm-group').classList.add('hidden');
  campoMatricula({
    campo: 'vt-matricula', repetir: 'checkVoteMat', dica: 'vt-mat-hint', cartao: 'vt-emp-card', botao: 'vt1-next',
    meta: e => `${e.shift} · ${e.sector}`,
    guardar: e => { S.vEmp = e; },
    /* A matricula esta no cracha de todo mundo. A data de admissao
       nao, e o servidor nunca devolve: so diz se existe. */
    depois: emp => {
      const pede = DB.online ? emp.tem_admissao !== false : !!emp.admission_date;
      $('vt-adm-group').classList.toggle('hidden', !pede);
      if (pede) { $('vt1-next').disabled = true; checkVoteAdm(); }
    },
  });
}

function checkVoteAdm() {
  const v = $('vt-admissao').value, hint = $('vt-adm-hint');
  const ok = /^\d{4}-\d{2}-\d{2}$/.test(v) && new Date(v) <= new Date();
  $('vt-admissao').className = v ? (ok ? 'form-input ok' : 'form-input err') : 'form-input';
  $('vt1-next').disabled = !(S.vEmp && ok);
  if (v && !ok) { hint.textContent = 'Data inválida.'; hint.className = 'field-hint err'; }
  else { hint.textContent = 'A matrícula está no crachá; a data de admissão, não. Confirmar as duas garante que ninguém vote no seu lugar.'; hint.className = 'field-hint'; }
}

function votoStep(n) {
  ['voto-1', 'voto-2', 'voto-3', 'voto-ok'].forEach(i => $(i).classList.add('hidden'));
  if (n === 2) {
    const cands = candidatesOf(S.vElection.id);
    $('vt-candidates').innerHTML = cands.length ? cands.map(c =>
      `<button class="cand-pick" onclick="pickCand('${c.id}')">
        <div class="cand-avatar">${esc(initials(c.name))}</div>
        <div><div class="cand-name">${esc(c.name)}</div>
        <div class="cand-meta">${esc(c.shift)} · ${esc(c.sector || '')}</div></div>
        <div class="cand-arrow">›</div></button>`).join('')
      : emptyBox('usuarios', 'Nenhum candidato', 'Procure a supervisão.');
  }
  if (n === 3) {
    const c = byId(M.candidates, S.vCand);
    $('vt-confirm-box').innerHTML = `<div class="vote-modal-avatar">${esc(initials(c.name))}</div>
      <div><div class="vote-modal-name">${esc(c.name)}</div>
      <div class="vote-modal-meta">${esc(c.shift)} · ${esc(c.sector || '')}</div></div>`;
  }
  $('voto-' + n).classList.remove('hidden');
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
function pickCand(id) { S.vCand = id; votoStep(3); }

/* O servidor devolve codigo seco; aqui vira frase de gente. */
function mensagemVoto(e) {
  const m = String(e.message || e);
  if (m.includes('ADMISSAO_OBRIGATORIA')) return 'Informe sua data de admissão para votar.';
  if (m.includes('ADMISSAO_NAO_CONFERE'))  return 'A data de admissão não confere com o cadastro. Procure a supervisão se estiver errada.';
  if (m.includes('JA_VOTOU'))              return 'Esta matrícula já votou nesta eleição.';
  if (m.includes('ELEICAO_FECHADA'))       return 'Esta eleição já foi encerrada.';
  if (m.includes('ELEICAO_DE_OUTRO_CD'))   return 'Esta eleição é de outro CD.';
  if (m.includes('MATRICULA_INVALIDA'))    return 'Matrícula não encontrada ou inativa.';
  return m;
}

async function confirmVote() {
  try {
    const adm = ($('vt-admissao').value || '') || null;
    if (DB.online) {
      // O vínculo eleitor→candidato nunca trafega de volta: a função
      // grava o voto no servidor e não devolve o candidato escolhido.
      await DB.rpc('cast_vote', { p_matricula: S.vEmp.matricula, p_candidate: S.vCand, p_admissao: adm });
      await refreshVoteCache();
    } else {
      const emp = M.employees.find(e => e.matricula === S.vEmp.matricula);
      if (emp && emp.admission_date && adm !== String(emp.admission_date).slice(0, 10)) {
        toast('A data de admissão não confere com o cadastro.', 'orange'); return;
      }
      const dup = M.votes.find(x => x.election_id === S.vElection.id
        && x.voter_matricula === S.vEmp.matricula && x.status === 'valid');
      if (dup) { toast('Esta matrícula já votou.', 'orange'); backToCanal(); return; }
      const rec = await DB.insert('votes', {
        election_id: S.vElection.id, cd: empCd(S.vEmp),
        voter_matricula: S.vEmp.matricula, voter_name: S.vEmp.name, voter_shift: S.vEmp.shift,
        candidate_id: S.vCand, status: 'valid',
        cancelled_at: null, cancelled_by: null, cancel_reason: null,
      });
      M.votes.push(rec);
    }
  } catch (e) { toast(mensagemVoto(e), 'red'); return; }
  ['voto-1', 'voto-2', 'voto-3'].forEach(i => $(i).classList.add('hidden'));
  $('voto-ok').classList.remove('hidden');
}

/* Recarrega apuração e participação a partir das views seguras. */
async function refreshVoteCache() {
  const els = uniq(M.elections.map(e => e.id));
  M.tallies = {}; M.participation = {};
  for (const id of els) {
    M.tallies[id] = await DB.voteTally(id);
    M.participation[id] = await DB.voteParticipation(id);
  }
}

/* ══════════ PONTOS ══════════ */
function renderPontos(f) {
  if (f) S.filter = f;
  if (!S.pontosCd) S.pontosCd = S.cd;
  const cds = S.user
    ? [{ value: REGIONAL, label: 'Regional' }, ...scopeCds().map(c => ({ value: c, label: c }))]
    : CDS.map(c => ({ value: c, label: c }));
  fillSelect('pontos-cd', cds, S.pontosCd);
  const escopo = (S.pontosCd === REGIONAL || S.pontosCd === 'TODOS') ? 'todos os CDs' : S.pontosCd;
  $('pontos-sub').textContent = S.user
    ? (S.user.role === 'supervisor' ? 'Apenas os pontos sob sua responsabilidade · ' + escopo
       : `${ROLE_LABEL[S.user.role]} · ${escopo}`)
    : 'Acompanhamento dos registros e prazos';
  renderOccKpis(); renderPendencias(); renderOccList();
}
function onPontosCdChange() {
  S.pontosCd = $('pontos-cd').value;
  S.dashCd = S.pontosCd;               // o filtro vale para o sistema inteiro
  const sel = $('dash-cd'); if (sel) sel.value = S.dashCd;
  renderPontos();
  if (S.user) renderDash();
}
function filterOcc(f, btn) {
  document.querySelectorAll('#page-pontos .pill-tab').forEach(b => b.classList.remove('active'));
  btn.classList.add('active'); renderPontos(f);
}
/* ══════════ PENDÊNCIAS ══════════
   Sem e-mail automático, é a tela que avisa. Para cada ponto em
   aberto sob minha responsabilidade, diz o que falta — e o que
   está mais perto de estourar vem primeiro. */
const PEND = {
  vencido:   { ordem: 0, label: 'Vencido',            tom: 'red',    ico: 'alerta'  },
  vencendo:  { ordem: 1, label: 'Vence em menos de 12h', tom: 'orange', ico: 'relogio' },
  semResp:   { ordem: 2, label: 'Sem responsável',    tom: 'blue',   ico: 'usuario' },
  semDevol:  { ordem: 3, label: 'Sem devolutiva',     tom: 'blue',   ico: 'balao'   },
};

/* O ponto é meu se eu posso tratá-lo ou se fui designado nele. */
function meuPonto(o) {
  if (!S.user || !o || o.status !== 'open') return false;
  if (canTreat(o)) return true;
  return o.assignee_kind === 'profile' && o.assignee_id === S.user.id;
}

function pendenciaDe(o) {
  if (!meuPonto(o)) return null;
  const r = remaining(o);
  if (r <= 0) return 'vencido';
  if (r < 12 * H) return 'vencendo';
  if (!o.assignee_name) return 'semResp';
  if (!o.first_response_at) return 'semDevol';
  return null;
}

function minhasPendencias() {
  return pontosOccurrences()
    .map(o => ({ o, p: pendenciaDe(o) }))
    .filter(x => x.p)
    .sort((a, b) => PEND[a.p].ordem - PEND[b.p].ordem || remaining(a.o) - remaining(b.o));
}

function renderPendencias() {
  const caixa = $('occ-pend');
  if (!caixa) return;
  const lista = S.user ? minhasPendencias() : [];
  const aba = $('occ-tab-pend');
  if (aba) {
    aba.classList.toggle('hidden', !S.user);
    aba.innerHTML = 'Minhas pendências' +
      (lista.length ? ` <span class="pill-badge">${lista.length}</span>` : '');
  }
  if (!lista.length) { caixa.classList.add('hidden'); return; }

  const grupos = Object.keys(PEND)
    .map(k => ({ k, n: lista.filter(x => x.p === k).length }))
    .filter(g => g.n);

  caixa.classList.remove('hidden');
  caixa.innerHTML = `
    <div class="pend-head">
      <span class="pend-ico">${ico('alerta', 16)}</span>
      <div>
        <div class="pend-title">${lista.length} ponto${lista.length > 1 ? 's' : ''} esperando você</div>
        <div class="pend-sub">O sistema ainda não envia e-mail — esta é a sua caixa de entrada.</div>
      </div>
      <button class="btn-ghost sm" onclick="filterOcc('pendencia', document.getElementById('occ-tab-pend'))">Ver lista</button>
    </div>
    <div class="pend-chips">
      ${grupos.map(g => `<span class="pend-chip ${PEND[g.k].tom}">
        ${ico(PEND[g.k].ico, 12)} ${g.n} ${esc(PEND[g.k].label.toLowerCase())}</span>`).join('')}
    </div>`;
}

function renderOccKpis() {
  const l = pontosOccurrences();
  const open = l.filter(o => o.status === 'open').length;
  const exp = l.filter(o => o.status === 'open' && remaining(o) <= 0).length;
  const done = l.filter(o => o.status === 'done').length;
  $('occ-kpis').innerHTML = `
    <div class="occ-kpi"><div class="kv" style="color:var(--blue2)">${l.length}</div><div class="kl">Total</div></div>
    <div class="occ-kpi"><div class="kv" style="color:var(--blue2)">${open}</div><div class="kl">Em aberto</div></div>
    <div class="occ-kpi"><div class="kv" style="color:var(--red)">${exp}</div><div class="kl">Vencidos</div></div>
    <div class="occ-kpi"><div class="kv" style="color:var(--green)">${done}</div><div class="kl">Tratados</div></div>`;
}
function renderOccList() {
  if (S.timer) clearInterval(S.timer);
  let l = [...pontosOccurrences()].sort((a, b) => toMs(b.created_at) - toMs(a.created_at));
  if (S.filter === 'aberto') l = l.filter(o => o.status === 'open');
  if (S.filter === 'vencido') l = l.filter(o => o.status === 'open' && remaining(o) <= 0);
  if (S.filter === 'tratado') l = l.filter(o => o.status === 'done');
  if (S.filter === 'pendencia') {
    const ids = minhasPendencias().map(x => x.o.id);
    l = l.filter(o => ids.includes(o.id))
         .sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
  }
  $('occ-count').textContent = l.length + ' registro' + (l.length !== 1 ? 's' : '');

  if (!l.length) {
    if (S.filter === 'pendencia') {
      $('occ-list').innerHTML = emptyBox('check', 'Nada esperando por você',
        'Todo ponto sob sua responsabilidade tem responsável, devolutiva e prazo em dia.');
      return;
    }
    $('occ-list').innerHTML = emptyBox(S.filter === 'tratado' ? 'check' : 'lista',
      'Nenhum ponto ' + (S.filter === 'tratado' ? 'tratado' : S.filter === 'vencido' ? 'vencido' : S.filter === 'aberto' ? 'em aberto' : 'registrado'),
      S.filter === 'todos' ? 'Registre um novo ponto de atenção para começar.' : 'Nenhum ponto nesta categoria.');
    return;
  }

  $('occ-list').innerHTML = l.map(o => {
    const t = byId(M.log_themes, o.theme_id) || { icon: '', label: '—' };
    const c = slaInfo(o.sla_hours || 72);
    const sup = byId(M.profiles, o.supervisor_id);
    const rem = remaining(o);
    let tc, tt;
    if (o.status === 'done') { tc = 't-done'; tt = 'Tratado'; }
    else if (rem <= 0) { tc = 't-expired'; tt = 'VENCIDO'; }
    else if (rem < 12 * H) { tc = 't-warn'; tt = fmtTimer(rem); }
    else { tc = 't-ok'; tt = fmtTimer(rem); }
    const cc = o.status === 'done' ? 'c-done' : rem <= 0 ? 'c-expired' : rem < 12 * H ? 'c-warn' : 'c-open';
    const note = o.status === 'done' && o.resolution_note;
    const rodape = note || (o.status === 'open' && (o.first_response_note || prorrogado(o)));
    return `<div class="occ-wrap">
      <div class="occ-card ${cc} ${rodape ? 'has-note' : ''}" id="card-${o.id}">
        <div class="occ-inner">
          <div class="occ-icon">${temaIco(t.icon, 18)}</div>
          <div class="occ-body">
            <div class="occ-theme-label"><span>${esc(t.label)}</span>
              <span class="badge ${c.badge}">${dot(c.tone)} ${c.label} · ${o.sla_hours || 72}h</span>
              ${prorrogado(o) ? `<span class="badge badge-purple" title="${esc(o.extension_reason || '')}">Prorrogado ${o.extension_count}×</span>` : ''}
              ${o.first_response_at && o.status === 'open' ? `<span class="badge badge-blue">Em tratativa</span>` : ''}
              ${o.reassigned_at ? `<span class="badge badge-gray" title="${esc(o.reassign_reason || '')}">Transferido</span>` : ''}</div>
            <div class="occ-title">${esc(o.title)}</div>
            <div class="occ-desc">${esc(o.description)}</div>
            <div class="occ-meta">
              <span class="occ-author">${ico('usuario',12)} ${esc(o.author_name)} (${esc(o.author_matricula)})</span>
              ${o.location ? `<span class="occ-place">${ico('local',12)} ${esc(o.location)}</span>` : ''}
              ${sup ? `<span class="occ-sup">${ico('usuario',12)} ${esc(sup.name)}</span>` : ''}
              <span class="occ-date">${ico('calendario',12)} ${fmtDate(o.created_at)}</span>
              ${o.assignee_name ? `<span class="occ-assignee">${ico('check',12)} ${esc(o.assignee_name)}</span>` : ''}
              ${o.first_response_at ? `<span class="occ-resp" title="Primeira devolutiva">${ico('balao',12)} ${fmtDate(o.first_response_at)}</span>` : ''}
              <span class="occ-timer ${tc}" id="timer-${o.id}">${tt}</span>
            </div>
          </div>
        </div>
        <div class="occ-actions">
          ${o.status === 'open'
            ? (canTreat(o) ? `
                <button class="btn-tratar" onclick="openTratar('${o.id}')">Concluir</button>
                <div class="occ-sub-acts">
                  <button class="btn-ghost sm" title="Designar quem executa" onclick="openAssign('${o.id}')">${ico('usuario', 13)} Designar</button>
                  <button class="btn-ghost sm" title="Registrar devolutiva" onclick="openResposta('${o.id}')">${ico('balao', 13)} Responder</button>
                  <button class="btn-ghost sm" title="Prorrogar prazo" onclick="openPrazo('${o.id}')">${ico('relogio', 13)} Prazo</button>
                </div>`
              : `<span class="badge badge-gray">Aguardando</span>`)
            : `<span class="badge badge-green">Concluído</span>`}
          ${isAdmin() ? `<div class="admin-acts">
            ${o.status === 'open' ? `<button class="btn-icon" title="Trocar coordenador" onclick="openReassign('${o.id}')">${ico('troca', 14)}</button>` : ''}
            <button class="btn-icon del" title="Excluir ponto" onclick="openDeleteOcc('${o.id}')">${ico('lixeira', 14)}</button>
          </div>` : ''}
        </div>
      </div>
      ${note ? `<div class="occ-resolution"><strong>Devolutiva final:</strong> ${esc(o.resolution_note)}
        <br><em>${esc(o.resolved_by)} · ${fmtDate(o.resolved_at)}</em></div>` : ''}
      ${o.status === 'open' && o.first_response_note ? `<div class="occ-resolution parcial">
        <strong>Em tratativa:</strong> ${esc(o.first_response_note)}
        <br><em>${esc(o.first_response_by || '')} · ${fmtDate(o.first_response_at)}</em></div>` : ''}
      ${o.status === 'open' && prorrogado(o) ? `<div class="occ-resolution prorrog">
        <strong>Prazo prorrogado em ${o.extension_days} dia(s):</strong> ${esc(o.extension_reason || '')}
        <br><em>${esc(o.extended_by || '')} · novo prazo ${fmtDate(prazoDe(o))}</em></div>` : ''}
    </div>`;
  }).join('');
  startTimers();
}
function startTimers() {
  if (S.timer) clearInterval(S.timer);
  S.timer = setInterval(() => {
    M.occurrences.forEach(o => {
      if (o.status !== 'open') return;
      const el = $('timer-' + o.id), card = $('card-' + o.id);
      if (!el) return;
      const rem = remaining(o);
      const note = '';
      if (rem <= 0) { el.className = 'occ-timer t-expired'; el.textContent = 'VENCIDO'; if (card) card.className = 'occ-card c-expired' + note; refreshBanner(); }
      else if (rem < 12 * H) { el.className = 'occ-timer t-warn'; el.textContent = fmtTimer(rem); if (card) card.className = 'occ-card c-warn' + note; }
      else { el.className = 'occ-timer t-ok'; el.textContent = fmtTimer(rem); }
    });
  }, 1000);
}
function openTratar(id) {
  const o = byId(M.occurrences, id); if (!o) return;
  S._tratarId = id;
  const t = byId(M.log_themes, o.theme_id) || { icon: '', label: '—' };
  const c = slaInfo(o.sla_hours || 72);
  $('tratar-preview').innerHTML = `<div class="cb-label">${esc(t.label)} · ${dot(c.tone)} ${c.label}</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(o.title)}</div>
    <div style="font-size:.85rem;color:var(--text2)">${esc(o.description)}</div>`;
  $('tratar-note').value = ''; $('tratar-char').textContent = '0 / 300'; $('tratar-btn').disabled = true;
  openModal('modal-tratar');
  setTimeout(() => $('tratar-note').focus(), 100);
}
async function confirmTratar() {
  const note = $('tratar-note').value.trim();
  if (note.length < 10) return;
  try {
    if (DB.online) {
      await DB.rpc('close_occurrence', { p_occurrence: S._tratarId, p_note: note });
      M.occurrences = await DB.select('occurrences');
    } else {
      const o = byId(M.occurrences, S._tratarId);
      const agora = Date.now();
      const patch = { status: 'done', resolved_at: agora,
        resolved_by: S.user ? S.user.name : 'Coordenação', resolution_note: note,
        first_response_at: o.first_response_at || agora,
        first_response_note: o.first_response_note || note,
        first_response_by: o.first_response_by || (S.user ? S.user.name : 'Coordenação') };
      await DB.update('occurrences', S._tratarId, patch);
      Object.assign(o, patch);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  DB.notificar('concluido', S._tratarId);   // devolutiva por e-mail
  closeModal('modal-tratar'); renderPontos(); refreshBanner();
  if (S.user) renderDash();
  toast('Ponto concluído. Devolutiva enviada à coordenação.', 'green');
}
/* ---- Trocar responsável (somente admin) ---- */
function supervisorOptions(excludeId) {
  return M.profiles
    .filter(u => ['supervisor', 'coordenador'].includes(u.role) && u.active !== false && u.id !== excludeId)
    .map(u => ({ value: u.id, label: `${u.name} — ${ROLE_LABEL[u.role]} · ${u.cd}` }));
}

function openReassign(id) {
  const o = byId(M.occurrences, id); if (!o) return;
  S._reassignId = id;
  const t = byId(M.log_themes, o.theme_id) || { icon: '', label: '—' };
  const atual = byId(M.profiles, o.supervisor_id);
  $('ra-preview').innerHTML = `<div class="cb-label">${esc(t.label)}</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(o.title)}</div>
    <div style="font-size:.85rem;color:var(--text2)">Responsável atual: <strong>${esc(atual ? atual.name : 'não definido')}</strong></div>`;
  const opts = supervisorOptions(o.supervisor_id);
  if (!opts.length) { toast('Não há outro supervisor disponível para receber o ponto.', 'orange'); return; }
  fillSelect('ra-supervisor', opts);
  $('ra-reason').value = ''; $('ra-char').textContent = '0 / 200'; $('ra-btn').disabled = true;
  openModal('modal-reassign');
  setTimeout(() => $('ra-reason').focus(), 100);
}

function validateReassign() {
  const v = $('ra-reason').value;
  $('ra-char').textContent = v.length + ' / 200';
  $('ra-char').className = 'char-hint ' + (v.trim().length < 5 ? 'warn' : 'ok');
  $('ra-btn').disabled = v.trim().length < 5 || !$('ra-supervisor').value;
}

async function confirmReassign() {
  const novo = $('ra-supervisor').value;
  const motivo = $('ra-reason').value.trim();
  if (!novo || motivo.length < 5) return;
  const o = byId(M.occurrences, S._reassignId);
  try {
    if (DB.online) {
      await DB.rpc('reassign_occurrence', {
        p_occurrence: S._reassignId, p_supervisor: novo, p_reason: motivo,
      });
      M.occurrences = await DB.select('occurrences');
    } else {
      const patch = {
        reassigned_from: o.supervisor_id, supervisor_id: novo,
        reassigned_by: S.user.name, reassigned_at: Date.now(), reassign_reason: motivo,
      };
      await DB.update('occurrences', S._reassignId, patch);
      Object.assign(o, patch);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  const p = byId(M.profiles, novo);
  closeModal('modal-reassign'); renderPontos(); renderDash(); refreshBanner();
  toast('Ponto transferido para ' + (p ? p.name : 'novo responsável') + '.', 'green');
}

/* ---- Excluir ponto (somente admin) ---- */
function openDeleteOcc(id) {
  const o = byId(M.occurrences, id); if (!o) return;
  S._delOccId = id;
  const t = byId(M.log_themes, o.theme_id) || { icon: '', label: '—' };
  $('do-preview').innerHTML = `<div class="cb-label">${esc(t.label)} · ${fmtDate(o.created_at)}</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(o.title)}</div>
    <div style="font-size:.85rem;color:var(--text2)">${esc(o.description)}</div>
    <div style="font-size:11.5px;color:var(--text3);margin-top:5px">Registrado por ${esc(o.author_name)} (${esc(o.author_matricula)})</div>`;
  $('do-reason').value = ''; $('do-char').textContent = '0 / 200'; $('do-btn').disabled = true;
  openModal('modal-del-occ');
  setTimeout(() => $('do-reason').focus(), 100);
}

async function confirmDeleteOcc() {
  const motivo = $('do-reason').value.trim();
  if (motivo.length < 5) return;
  try {
    if (DB.online) await DB.rpc('delete_occurrence', { p_occurrence: S._delOccId, p_reason: motivo });
    else await DB.remove('occurrences', S._delOccId);
  } catch (e) { toast(e.message, 'red'); return; }
  M.occurrences = M.occurrences.filter(o => o.id !== S._delOccId);
  closeModal('modal-del-occ'); renderPontos(); renderDash(); refreshBanner();
  toast('Ponto excluído.', 'orange');
}

/* ══════════ DESIGNAR · RESPONDER · PRORROGAR ══════════ */

/* ---- Designar quem vai executar ---- */
function openAssign(id) {
  const o = byId(M.occurrences, id); if (!o) return;
  S._assignId = id; S._assignPick = null;
  const t = byId(M.log_themes, o.theme_id) || { label: '—' };
  $('as-preview').innerHTML = `<div class="cb-label">${esc(t.label)} · ${esc(o.cd)}</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(o.title)}</div>
    ${o.assignee_name ? `<div style="font-size:.85rem;color:var(--text2)">Responsável atual: <strong>${esc(o.assignee_name)}</strong></div>` : ''}`;
  $('as-busca').value = '';
  $('as-escolhido').classList.add('hidden');
  $('as-lista').classList.add('hidden');
  $('as-btn').disabled = true;
  openModal('modal-assign');
  setTimeout(() => $('as-busca').focus(), 100);
}

/* Busca unificada: colaboradores + gestores. */
function candidatosResponsavel() {
  const o = byId(M.occurrences, S._assignId);
  const cd = o ? o.cd : S.dashCd;
  const emps = M.employees
    .filter(e => e.active !== false && (e.cd === cd || e.cd === REGIONAL))
    .map(e => ({ kind: 'employee', id: e.id, nome: e.name,
                 papel: e.job_title || e.sector || 'Colaborador',
                 extra: `${e.matricula} · ${e.shift}`, mat: e.matricula }));
  const gest = M.profiles
    .filter(u => u.active !== false && (u.cd === cd || u.cd === REGIONAL || u.cd === 'TODOS'))
    .map(u => ({ kind: 'profile', id: u.id, nome: u.name,
                 papel: ROLE_LABEL[u.role] || 'Gestor',
                 extra: `${u.matricula} · ${u.cd}`, mat: u.matricula }));
  return [...gest, ...emps];
}

function buscarResponsavel() {
  const q = $('as-busca').value.trim().toLowerCase();
  const lista = $('as-lista');
  let itens = candidatosResponsavel();
  if (q) {
    itens = itens.filter(x =>
      x.nome.toLowerCase().includes(q) ||
      String(x.mat || '').toLowerCase().includes(q) ||
      x.papel.toLowerCase().includes(q));
  }
  itens = itens.slice(0, 40);

  if (!itens.length) {
    lista.innerHTML = `<div class="pick-vazio">Ninguém encontrado para "${esc(q)}"</div>`;
    lista.classList.remove('hidden');
    return;
  }
  lista.innerHTML = itens.map(x => `
    <button class="pick-item" onclick="escolherResponsavel('${x.kind}','${x.id}')">
      <span class="pick-av ${x.kind === 'profile' ? 'gest' : ''}">${esc(initials(x.nome))}</span>
      <span class="pick-tx">
        <span class="pick-nome">${esc(x.nome)}</span>
        <span class="pick-meta">${esc(x.papel)} · ${esc(x.extra)}</span>
      </span>
      ${x.kind === 'profile' ? '<span class="pick-tag">gestor</span>' : ''}
    </button>`).join('');
  lista.classList.remove('hidden');
}

function escolherResponsavel(kind, id) {
  const x = candidatosResponsavel().find(c => c.kind === kind && c.id === id);
  if (!x) return;
  S._assignPick = x;
  $('as-busca').value = x.nome;
  $('as-lista').classList.add('hidden');
  const box = $('as-escolhido');
  box.classList.remove('hidden');
  box.className = 'emp-card';
  box.innerHTML = `<div class="emp-avatar">${esc(initials(x.nome))}</div><div>
    <div class="emp-name">${esc(x.nome)}</div>
    <div class="emp-meta">${esc(x.papel)} · ${esc(x.extra)}</div></div>`;
  $('as-btn').disabled = false;
}

async function confirmAssign() {
  const x = S._assignPick; if (!x) return;
  try {
    if (DB.online) {
      await DB.rpc('assign_occurrence', { p_occurrence: S._assignId, p_kind: x.kind, p_person: x.id });
      M.occurrences = await DB.select('occurrences');
    } else {
      const patch = { assignee_kind: x.kind, assignee_id: x.id, assignee_name: x.nome,
                      assignee_role: x.papel, assigned_at: Date.now(),
                      assigned_by: S.user ? S.user.name : 'Coordenação' };
      await DB.update('occurrences', S._assignId, patch);
      Object.assign(byId(M.occurrences, S._assignId), patch);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  closeModal('modal-assign'); renderPontos(); renderDash();
  toast(x.nome + ' designado(a) como responsável.', 'green');
}

/* ---- Primeira devolutiva (ponto segue aberto) ---- */
function openResposta(id) {
  const o = byId(M.occurrences, id); if (!o) return;
  S._respId = id;
  const t = byId(M.log_themes, o.theme_id) || { label: '—' };
  $('rp-preview').innerHTML = `<div class="cb-label">${esc(t.label)} · prazo até ${fmtDate(prazoDe(o))}</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(o.title)}</div>
    ${o.first_response_at ? `<div style="font-size:.82rem;color:var(--text2)">Primeira resposta em ${fmtDate(o.first_response_at)} — esta atualiza o texto.</div>` : ''}`;
  $('rp-note').value = o.first_response_note || '';
  countChar('rp-note', 'rp-char', 400, 10, 'rp-btn');
  openModal('modal-resposta');
  setTimeout(() => $('rp-note').focus(), 100);
}

async function confirmResposta() {
  const nota = $('rp-note').value.trim();
  if (nota.length < 10) return;
  try {
    if (DB.online) {
      await DB.rpc('first_response', { p_occurrence: S._respId, p_note: nota });
      M.occurrences = await DB.select('occurrences');
    } else {
      const o = byId(M.occurrences, S._respId);
      const patch = { first_response_at: o.first_response_at || Date.now(),
                      first_response_note: nota,
                      first_response_by: S.user ? S.user.name : 'Coordenação' };
      await DB.update('occurrences', S._respId, patch);
      Object.assign(o, patch);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  DB.notificar('resposta', S._respId);
  closeModal('modal-resposta'); renderPontos(); renderDash();
  toast('Devolutiva registrada. Aparece nas pendências da coordenação.', 'green');
}

/* ---- Prorrogar prazo ---- */
const PZ_ATALHOS = [3, 7, 15, 30];

function openPrazo(id) {
  const o = byId(M.occurrences, id); if (!o) return;
  S._prazoId = id;
  const t = byId(M.log_themes, o.theme_id) || { label: '—' };
  const venc = prazoDe(o), atrasado = venc < Date.now();
  $('pz-preview').innerHTML = `<div class="cb-label">${esc(t.label)} · ${esc(o.cd)}</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(o.title)}</div>
    <div style="font-size:.85rem;color:${atrasado ? 'var(--red)' : 'var(--text2)'}">
      Prazo atual: <strong>${fmtDate(venc)}</strong>${atrasado ? ' — vencido' : ''}</div>
    ${o.extension_count ? `<div style="font-size:11.5px;color:var(--text3);margin-top:4px">
      Já prorrogado ${o.extension_count}× — último motivo: ${esc(o.extension_reason || '')}</div>` : ''}`;
  $('pz-atalhos').innerHTML = PZ_ATALHOS.map(d =>
    `<button class="dia-chip" onclick="setPrazoDias(${d})">${d} dias</button>`).join('');
  $('pz-dias').value = 7;
  $('pz-motivo').value = '';
  validarPrazo();
  openModal('modal-prazo');
  setTimeout(() => $('pz-motivo').focus(), 100);
}

function setPrazoDias(d) { $('pz-dias').value = d; validarPrazo(); }

function validarPrazo() {
  const d = parseInt($('pz-dias').value, 10);
  const m = $('pz-motivo').value;
  $('pz-char').textContent = m.length + ' / 300';
  $('pz-char').className = 'char-hint ' + (m.trim().length < 10 ? 'warn' : 'ok');
  const dOk = d >= 1 && d <= 180;
  $('pz-ate').textContent = dOk
    ? 'Novo prazo até ' + fmtDate(Date.now() + d * DAY)
    : 'Informe de 1 a 180 dias';
  $('pz-ate').className = 'field-hint ' + (dOk ? 'ok' : 'err');
  document.querySelectorAll('.dia-chip').forEach(b =>
    b.classList.toggle('on', parseInt(b.textContent, 10) === d));
  $('pz-btn').disabled = !dOk || m.trim().length < 10;
}

async function confirmPrazo() {
  const d = parseInt($('pz-dias').value, 10);
  const motivo = $('pz-motivo').value.trim();
  if (!(d >= 1 && d <= 180) || motivo.length < 10) return;
  try {
    if (DB.online) {
      await DB.rpc('extend_occurrence', { p_occurrence: S._prazoId, p_days: d, p_reason: motivo });
      M.occurrences = await DB.select('occurrences');
    } else {
      const o = byId(M.occurrences, S._prazoId);
      const patch = { deadline_at: Date.now() + d * DAY, extension_days: d,
                      extension_reason: motivo, extended_at: Date.now(),
                      extended_by: S.user ? S.user.name : 'Coordenação',
                      extension_count: (o.extension_count || 0) + 1 };
      await DB.update('occurrences', S._prazoId, patch);
      Object.assign(o, patch);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  DB.notificar('prorrogado', S._prazoId);
  closeModal('modal-prazo'); renderPontos(); renderDash(); refreshBanner();
  toast(`Prazo prorrogado em ${d} dia${d > 1 ? 's' : ''}.`, 'green');
}

function refreshBanner() {
  if (!S.user) {   // colaborador não acompanha prazos
    $('attn-banner').style.display = 'none';
    $('nav-dot').className = 'nav-dot';
    return;
  }
  const l = visibleOccurrences();
  const exp = l.filter(o => o.status === 'open' && remaining(o) <= 0).length;
  const warn = l.filter(o => o.status === 'open' && remaining(o) > 0 && remaining(o) < 12 * H).length;
  const b = $('attn-banner');
  if (exp > 0) {
    $('attn-text').textContent = `${exp} ponto${exp > 1 ? 's' : ''} de atenção vencido${exp > 1 ? 's' : ''}`;
    $('attn-cnt').textContent = exp;
    b.style.display = 'flex';
  } else b.style.display = 'none';
  $('nav-dot').className = 'nav-dot' + ((exp + warn) > 0 ? ' show' : '');
}

/* ══════════ LOGIN ══════════ */
async function doLogin() {
  const m = $('l-user').value.trim(), p = $('l-pass').value;
  const err = $('l-err');
  if (!m || !p) { err.textContent = 'Informe o e-mail e a senha.'; err.classList.remove('hidden'); return; }
  const btn = document.querySelector('#gestor-login .btn-primary');
  btn.disabled = true; btn.textContent = 'Entrando...';
  try {
    const u = await DB.signIn(m, p);
    S.user = u;
    S.dashCd = (u.cd === REGIONAL || u.cd === 'TODOS') ? REGIONAL : u.cd;
    S.pontosCd = S.dashCd;
    err.classList.add('hidden');
    $('l-user').value = ''; $('l-pass').value = '';
    await loadAll();
    $('gestor-login').classList.add('hidden');
    $('gestor-dash').classList.remove('hidden');
    $('nav-user').classList.remove('hidden');
    $('nav-user-av').textContent = initials(u.name);
    $('nav-user-nm').textContent = u.name.split(' ')[0];
    $('nav-user-rl').textContent = ROLE_LABEL[u.role];
    $('dash-user-info').textContent = `${u.name} · ${ROLE_LABEL[u.role]} · ${u.cd}`;
    buildDashTabs(); renderDash(); applyNavAccess(); refreshBanner();
    toast('Bem-vindo(a), ' + u.name.split(' ')[0] + '!', 'blue');
  } catch (e) {
    err.textContent = e.message || 'Não foi possível entrar.';
    err.classList.remove('hidden');
  } finally {
    btn.disabled = false; btn.textContent = 'Entrar';
  }
}
async function doLogout() {
  await DB.signOut();
  S.user = null;
  $('gestor-dash').classList.add('hidden');
  $('gestor-login').classList.remove('hidden');
  $('nav-user').classList.add('hidden');
  await loadAll({ completo: !DB.online });
  applyNavAccess();
  goPage('home');
}
function buildDashTabs() {
  const tabs = [
    { id: 'logistica',    ico: 'raio',       label: 'Logística',     roles: ['gerente', 'coordenador', 'supervisor', 'admin'] },
    { id: 'participacao', ico: 'checkBox',   label: 'Participação',  roles: ['gerente', 'coordenador', 'supervisor', 'admin'] },
    { id: 'pesquisa',     ico: 'doc',        label: 'Resultados',    roles: ['admin'] },
    { id: 'votos',        ico: 'urna',       label: 'Votação',       roles: ['gerente', 'coordenador', 'supervisor', 'admin'] },
    { id: 'eleicoes',     ico: 'trofeu',     label: 'Eleições',      roles: ['gerente', 'coordenador', 'admin'] },
    { id: 'rodadas',      ico: 'calendario', label: 'Rodadas',       roles: ['gerente', 'coordenador', 'admin'] },
    { id: 'qrcode',       ico: 'qr',         label: 'QR Codes',      roles: ['coordenador', 'admin'] },
    { id: 'config',       ico: 'engrenagem', label: 'Configurações', roles: ['admin'] },
  ].filter(t => t.roles.includes(S.user.role));
  $('dash-tabs').innerHTML = tabs.map((t, i) =>
    `<button class="dash-tab ${i === 0 ? 'active' : ''}" onclick="showDashTab('${t.id}',this)">${ico(t.ico, 15)}${t.label}</button>`).join('');
  document.querySelectorAll('.dash-panel').forEach(p => p.classList.remove('active'));
  if (tabs.length) $('dtab-' + tabs[0].id).classList.add('active');
  const veTudo = S.user.cd === REGIONAL || S.user.cd === 'TODOS'|| S.user.role === 'admin' || S.user.role === 'gerente';
  const cds = veTudo
    ? [{ value: REGIONAL, label: 'Regional — todos os CDs' }, ...CDS.map(c => ({ value: c, label: c }))]
    : [{ value: S.user.cd, label: S.user.cd }];
  fillSelect('dash-cd', cds, S.dashCd);
}
function showDashTab(id, btn) {
  document.querySelectorAll('.dash-panel').forEach(p => p.classList.remove('active'));
  document.querySelectorAll('.dash-tab').forEach(b => b.classList.remove('active'));
  $('dtab-' + id).classList.add('active'); btn.classList.add('active');
  renderDash();
}
function onDashCdChange() {
  S.dashCd = $('dash-cd').value;
  S.pontosCd = S.dashCd;               // o filtro vale para o sistema inteiro
  const sel = $('pontos-cd'); if (sel) sel.value = S.pontosCd;
  renderDash();
  renderPontos();
  refreshBanner();
}
function renderDash() {
  if (!S.user) return;
  renderLogDash(); renderPartDash(); renderVoteDash();
  renderElections(); renderRounds();
  if (isAdmin()) { renderSurvDash(); renderConfig(); }
  if (['admin', 'coordenador'].includes(S.user.role)) renderQrTab();
}

/* ══════════ PARTICIPAÇÃO NA PESQUISA ══════════ */
function roundsInScope() {
  return M.survey_rounds.filter(r => dashCds().includes(r.cd)).sort((a, b) => toMs(a.created_at) - toMs(b.created_at));
}
function currentRoundForDash() {
  const cds = dashCds();
  return M.survey_rounds.find(r => cds.includes(r.cd) && r.status === 'open')
      || roundsInScope().slice(-1)[0] || null;
}
function renderPartDash() {
  const rd = currentRoundForDash();
  const rounds = roundsInScope();
  const emps = M.employees.filter(e => dashCds().includes(e.cd) && e.active !== false);
  S._partRound = rd;

  if (!rd) {
    $('part-kpis').innerHTML = `<div class="kpi-card dark"><div class="kpi-val">0</div><div class="kpi-lbl">Nenhuma rodada</div></div>
      <div class="kpi-card light"><div class="kpi-val">${emps.length}</div><div class="kpi-lbl">Colaboradores ativos</div></div>`;
    ['part-turnout', 'part-history'].forEach(i => $(i).innerHTML = noData('Nenhuma rodada de pesquisa cadastrada ainda.'));
    $('part-tbody').innerHTML = `<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text3)">Nenhuma rodada cadastrada.</td></tr>`;
    return;
  }

  const parts = M.survey_participations.filter(p => p.round_id === rd.id);
  const pct = emps.length ? Math.round(parts.length / emps.length * 100) : 0;
  const faltam = emps.length - parts.length;
  $('part-kpis').innerHTML = `
    <div class="kpi-card dark"><div class="kpi-val">${parts.length}</div><div class="kpi-lbl">Participaram</div></div>
    <div class="kpi-card light"><div class="kpi-val" style="color:var(--red)">${faltam}</div><div class="kpi-lbl">Faltam participar</div></div>
    <div class="kpi-card light"><div class="kpi-val">${emps.length}</div><div class="kpi-lbl">Colaboradores ativos</div></div>
    <div class="kpi-card light"><div class="kpi-val">${pct}%</div><div class="kpi-lbl">Adesão</div></div>
    <div class="kpi-card light"><div class="kpi-val sm">${rd.status === 'open' ? 'Aberta' : 'Encerrada'}</div><div class="kpi-lbl">${esc(rd.title)}</div></div>`;

  $('part-sub').textContent = `${esc(rd.title)} · ${rounds.length} rodada${rounds.length !== 1 ? 's' : ''} no histórico`;

  $('part-turnout').innerHTML = SHIFTS.map(sh => {
    const e = emps.filter(x => x.shift === sh);
    const p = parts.filter(x => x.shift === sh).length;
    return donut(e.length ? Math.round(p / e.length * 100) : 0, esc(sh), `${p} de ${e.length} participaram`);
  }).join('');

  $('part-history').innerHTML = rounds.length ? rounds.slice(-6).reverse().map(r => {
    const n = M.survey_participations.filter(p => p.round_id === r.id).length;
    const base = M.employees.filter(e => e.cd === r.cd && e.active !== false).length;
    const p = base ? Math.round(n / base * 100) : 0;
    return rankRow(r.status === 'open' ? '' : '', esc(r.title),
      `<span class="badge ${p >= 70 ? 'badge-green' : p >= 40 ? 'badge-orange' : 'badge-red'}">${p}%</span>`,
      p, `${n}/${base}`);
  }).join('') : noData('Sem histórico ainda.');

  renderPartTable();
}

function employeeHistory(emp) {
  const rounds = roundsInScope().filter(r => r.cd === emp.cd);
  const done = rounds.filter(r => M.survey_participations.some(p => p.round_id === r.id && p.matricula === emp.matricula)).length;
  return { done, total: rounds.length };
}

function filtroPart(v) {
  $('part-filter').value = v;
  S._mais_part = 0;
  renderPartTable();
}

function renderPartTable() {
  const rd = S._partRound; if (!rd) return;
  const q = ($('part-search').value || '').toLowerCase().trim();
  const f = $('part-filter').value;
  const parts = M.survey_participations.filter(p => p.round_id === rd.id);
  let rows = M.employees.filter(e => dashCds().includes(e.cd) && e.active !== false).map(e => {
    const p = parts.find(x => x.matricula === e.matricula);
    return { emp: e, part: p, hist: employeeHistory(e) };
  });
  if (q) rows = rows.filter(r => r.emp.matricula.toLowerCase().includes(q)
    || r.emp.name.toLowerCase().includes(q)
    || (r.emp.job_title || '').toLowerCase().includes(q));
  // contagem antes da lista, como no painel de produtividade
  const todas = rows;
  const nFez = todas.filter(r => r.part).length;
  const cont = $('part-contagem');
  if (cont) cont.innerHTML = `
    <button class="chip-cont ${f === 'todos' ? 'on' : ''}" onclick="filtroPart('todos')">Todos <b>${todas.length}</b></button>
    <button class="chip-cont verde ${f === 'fez' ? 'on' : ''}" onclick="filtroPart('fez')">Responderam <b>${nFez}</b></button>
    <button class="chip-cont cinza ${f === 'falta' ? 'on' : ''}" onclick="filtroPart('falta')">Faltam <b>${todas.length - nFez}</b></button>`;

  if (f === 'fez') rows = rows.filter(r => r.part);
  if (f === 'falta') rows = rows.filter(r => !r.part);
  rows.sort((a, b) => (a.part ? 1 : 0) - (b.part ? 1 : 0) || a.emp.name.localeCompare(b.emp.name));

  const total = rows.length;
  const limite = LINHAS_PAGINA + (S._mais_part || 0);
  const cortou = total > limite;
  rows = rows.slice(0, limite);
  const rodape = $('part-rodape');
  if (rodape) rodape.innerHTML = cortou
    ? `Mostrando ${rows.length} de ${total}. <button class="link-btn" onclick="maisLinhas('part')">Mostrar mais 60</button>`
    : (total ? `${total} ${total === 1 ? 'colaborador' : 'colaboradores'}.` : '');

  $('part-tbody').innerHTML = rows.length ? rows.map(r => {
    const h = r.hist;
    const hp = h.total ? Math.round(h.done / h.total * 100) : 0;
    return `<tr>
      <td><strong>${esc(r.emp.matricula)}</strong></td>
      <td>${esc(r.emp.name)}</td>
      <td style="font-size:12px;color:var(--text2)">${esc(r.emp.job_title || '—')}</td>
      <td style="font-size:12px;color:var(--text2)">${esc(r.emp.shift)}</td>
      <td style="font-size:12px;color:var(--text3);white-space:nowrap">${r.emp.admission_date ? fmtDateISO(r.emp.admission_date) : '—'}</td>
      <td>${r.part ? '<span class="badge badge-green">Sim</span>' : '<span class="badge badge-red">Não</span>'}</td>
      <td><div style="display:flex;align-items:center;gap:8px">
        <div style="flex:1;min-width:52px"><div class="rank-bar-bg"><div class="rank-bar-fill" style="width:${hp}%"></div></div></div>
        <span style="font-size:12px;font-weight:700;color:${hp >= 70 ? 'var(--green)' : hp >= 40 ? 'var(--orange)' : 'var(--red)'};white-space:nowrap">${h.done}/${h.total}</span>
      </div></td>
    </tr>`;
  }).join('') : `<tr><td colspan="7" style="text-align:center;padding:2rem;color:var(--text3)">Nenhum colaborador encontrado.</td></tr>`;
}

function exportParticipacao() {
  const rd = S._partRound;
  if (!rd) { toast('Nenhuma rodada para exportar.', 'orange'); return; }
  const rounds = roundsInScope();
  const head = ['Matrícula', 'Nome', 'Função', 'Turno', 'Setor', 'CD', 'Admissão', 'Rodada atual', 'Participações', 'Total de rodadas', '% Histórico'];
  const rows = [head];
  M.employees.filter(e => dashCds().includes(e.cd) && e.active !== false)
    .sort((a, b) => a.cd.localeCompare(b.cd) || a.name.localeCompare(b.name))
    .forEach(e => {
      const p = M.survey_participations.some(x => x.round_id === rd.id && x.matricula === e.matricula);
      const h = employeeHistory(e);
      rows.push([e.matricula, e.name, e.job_title || '', e.shift, e.sector, e.cd,
        e.admission_date ? fmtDateISO(e.admission_date) : '',
        p ? 'Sim' : 'Não', h.done, h.total, h.total ? Math.round(h.done / h.total * 100) + '%' : '—']);
    });
  const csv = rows.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'participacao-pesquisa-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('Lista de participação exportada!', 'green');
}

/* ══════════ DASH LOGÍSTICA ══════════ */
function donut(pct, title, sub, extra) {
  const r = 28, c = 2 * Math.PI * r, f = (pct / 100) * c;
  return `<div class="donut-row">
    <svg width="66" height="66" viewBox="0 0 66 66" style="flex-shrink:0">
      <circle cx="33" cy="33" r="${r}" fill="none" stroke="#e4ecf7" stroke-width="7"/>
      <circle cx="33" cy="33" r="${r}" fill="none" stroke="#0f5bbf" stroke-width="7"
        stroke-dasharray="${f} ${c - f}" stroke-linecap="round" transform="rotate(-90 33 33)"/>
      <text x="33" y="38" text-anchor="middle" font-size="12" font-weight="700" fill="#04336b">${pct}%</text>
    </svg>
    <div class="donut-info"><div class="dn">${title}</div><div class="ds">${sub}</div>${extra || ''}</div></div>`;
}
/* Gráfico de barras com eixo, linhas de referência e valor sobre
   a barra — em vez de barras soltas sem escala. */
const BAR_TONES = ['#1e3a8a', '#2563eb', '#3b82f6', '#60a5fa', '#93c5fd', '#bfdbfe'];

function barChart(itens, opts) {
  const o = opts || {};
  if (!itens.length) return noData(o.vazio || 'Sem dados ainda.');
  const max = Math.max(...itens.map(i => i.valor), 1);
  const topo = o.escala || Math.ceil(max / 5) * 5 || 5;
  const marcas = [topo, topo * 0.75, topo * 0.5, topo * 0.25, 0];

  return `<div class="plot">
    <div class="plot-grid">
      ${marcas.map((m, i) => `
        <div class="plot-line" style="top:${i * 25}%"></div>
        <div class="plot-y" style="top:${i * 25}%">${o.decimal ? m.toFixed(1) : Math.round(m)}</div>`).join('')}
    </div>
    <div class="plot-bars">
      ${itens.map((it, i) => `
        <div class="plot-col">
          <div class="plot-bar" style="height:${Math.max(2, it.valor / topo * 100)}%;background:${it.cor || BAR_TONES[i % BAR_TONES.length]}">
            <span class="plot-num">${o.decimal ? it.valor.toFixed(1) : it.valor}</span>
          </div>
          <div class="plot-lbl">${it.rotulo}</div>
        </div>`).join('')}
    </div>
  </div>`;
}

function rankRow(n, name, badge, barPct, score) {
  return `<div class="rank-row"><div class="rank-num">${n}</div>
    <div class="rank-body"><div class="rank-name"><span>${name}</span>${badge || ''}</div>
    <div class="rank-bar-bg"><div class="rank-bar-fill" style="width:${barPct}%"></div></div></div>
    <div class="rank-score">${score}</div></div>`;
}
const noData = m => `<p class="text-muted" style="padding:.5rem 0">${m}</p>`;

function renderLogDash() {
  const l = visibleOccurrences();
  const total = l.length, done = l.filter(o => o.status === 'done').length;
  const open = l.filter(o => o.status === 'open').length;
  const exp = l.filter(o => o.status === 'open' && remaining(o) <= 0).length;
  const hoje = l.filter(o => o.status === 'open' && remaining(o) > 0 && remaining(o) < 24 * H).length;
  const onTime = l.filter(o => o.status === 'done' && toMs(o.resolved_at) <= prazoDe(o)).length;
  const tempoMedio = done
    ? Math.round(l.filter(o => o.status === 'done')
        .reduce((a, o) => a + (toMs(o.resolved_at) - toMs(o.created_at)), 0) / done / H)
    : 0;

  /* Hierarquia: o número que exige ação vem primeiro e maior.
     Os demais recuam para uma faixa secundária. */
  $('log-kpis').innerHTML = `
    <div class="hero-row">
      <div class="hero-alert ${exp ? 'on' : 'off'}">
        <div class="hero-ic">${ico(exp ? 'alerta' : 'check', 19, exp ? '#dc2626' : '#16a34a')}</div>
        <div class="hero-tx">
          <div class="hero-v">${exp}</div>
          <div class="hero-l">${exp === 1 ? 'ponto com prazo vencido' : 'pontos com prazo vencido'}</div>
        </div>
        ${exp ? `<button class="hero-act" onclick="irParaVencidos()">Ver agora ${ico('seta', 12)}</button>` : ''}
      </div>
      <div class="hero-mini">
        <div class="hero-mv">${open}</div>
        <div class="hero-ml">Em aberto</div>
        ${hoje ? `<div class="hero-trend warn">${ico('relogio', 11)} ${hoje} vence${hoje > 1 ? 'm' : ''} em 24h</div>` : ''}
      </div>
      <div class="hero-mini">
        <div class="hero-mv">${total ? Math.round(done / total * 100) : 0}%</div>
        <div class="hero-ml">Taxa de resolução</div>
        <div class="hero-trend ${done && onTime / done >= 0.8 ? 'up' : 'warn'}">
          ${ico(done && onTime / done >= 0.8 ? 'subindo' : 'descendo', 11)}
          ${done ? Math.round(onTime / done * 100) : 0}% no prazo</div>
      </div>
    </div>

    <div class="mini-row">
      <div class="mini-c"><div class="mini-ic bg-blue">${ico('doc', 15, '#2563eb')}</div>
        <div><div class="mini-v">${total}</div><div class="mini-l">Total</div></div></div>
      <div class="mini-c"><div class="mini-ic bg-green">${ico('check', 15, '#16a34a')}</div>
        <div><div class="mini-v">${done}</div><div class="mini-l">Tratados</div></div></div>
      <div class="mini-c"><div class="mini-ic bg-amber">${ico('relogio', 15, '#d97706')}</div>
        <div><div class="mini-v">${hoje}</div><div class="mini-l">Vencem hoje</div></div></div>
      <div class="mini-c"><div class="mini-ic bg-purple">${ico('relogio', 15, '#7c3aed')}</div>
        <div><div class="mini-v">${tempoMedio}h</div><div class="mini-l">Tempo médio</div></div></div>
    </div>`;

  const cds = dashCds();
  $('log-chip-cd').textContent = cds.length > 1 ? 'Regional · ' + cds.length + ' CDs' : cds[0];
  /* Quem olha o painel precisa saber de onde vem o número antes de
     cobrar alguém por ele. */
  $('log-procedencia').innerHTML =
    `<b>De onde vem este painel.</b> ${total} ponto${total !== 1 ? 's' : ''} registrado${total !== 1 ? 's' : ''} `
    + `por colaboradores via QR Code em ${cds.length > 1 ? cds.join(', ') : cds[0]}, com matrícula validada na lista de colaboradores ativos.`
    + `<span class="sep">·</span>Prazo de cada tema definido em <b>Configurações</b>.`
    + `<span class="sep">·</span>Dados ${DB.online ? 'no Supabase, atualizados a cada carregamento' : 'neste navegador (modo offline)'}.`
    + `<span class="sep">·</span>Atualizado em <b>${new Date().toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}</b>.`;

  const stats = agruparPorTema(l, true);

  if (!stats.length) {
    ['log-bar', 'log-donuts', 'log-rank', 'log-sup', 'log-crit'].forEach(i =>
      $(i).innerHTML = noData('Nenhum ponto registrado neste CD. Os gráficos aparecem assim que o primeiro QR Code for lido na operação.'));
    return;
  }
  const max = Math.max(...stats.map(s => s.total));
  $('log-bar').innerHTML = barChart(
    stats.map(s => ({ valor: s.total, rotulo: esc(s.label) })),
    { vazio: 'Nenhum ponto registrado neste período. Troque o CD ou aguarde os primeiros registros.' });
  $('log-donuts').innerHTML = stats.map(s => donut(s.pct, `${temaIco(s.icon, 14)} ${esc(s.label)}`, `${s.done}/${s.total} tratados`,
    s.expired ? `<span class="badge badge-red" style="margin-top:3px">${s.expired} vencido${s.expired > 1 ? 's' : ''}</span>` : '')).join('');
  $('log-rank').innerHTML = stats.map((s, i) => rankRow(i + 1, `${temaIco(s.icon, 14)} ${esc(s.label)}`,
    i === 0 ? '<span class="badge badge-red">Maior volume</span>' : s.pct >= 80 ? '<span class="badge badge-green">Controlado</span>' : '<span class="badge badge-orange">Atenção</span>',
    Math.round(s.total / max * 100), s.total)).join('');

  const sups = M.profiles.filter(u => ['supervisor','coordenador'].includes(u.role)).map(u => {
    const all = l.filter(o => o.supervisor_id === u.id);
    const d = all.filter(o => o.status === 'done').length;
    const e = all.filter(o => o.status === 'open' && remaining(o) <= 0).length;
    return { name: u.name, total: all.length, done: d, expired: e, pct: all.length ? Math.round(d / all.length * 100) : 0 };
  }).filter(s => s.total > 0).sort((a, b) => b.total - a.total);
  $('log-sup').innerHTML = sups.length ? sups.map((s, i) => rankRow(i + 1, `${ico('usuario',13)} ${esc(s.name)}`,
    s.expired ? `<span class="badge badge-red">${s.expired} vencido${s.expired > 1 ? 's' : ''}</span>`
      : s.pct >= 80 ? '<span class="badge badge-green">Em dia</span>' : '<span class="badge badge-orange">Atenção</span>',
    s.pct, s.done + '/' + s.total)).join('') : noData('Nenhum ponto atribuído ainda. Cada ponto nasce com o responsável do tema cadastrado em Configurações.');

  $('log-crit').innerHTML = SLA_OPCOES.map(hh => {
    const c = slaInfo(hh), all = l.filter(o => (o.sla_hours || 72) === hh);
    if (!all.length) return '';
    const d = all.filter(o => o.status === 'done').length;
    const e = all.filter(o => o.status === 'open' && remaining(o) <= 0).length;
    const pr = all.filter(o => prorrogado(o)).length;
    return `<div class="crit-stat-row">
      <div class="crit-dot dot-bg-${c.tone}">${dot(c.tone)}</div>
      <div style="flex:1">
        <div style="font-size:13px;font-weight:700;color:var(--blue)">${hh}h · ${c.label}</div>
        <div style="font-size:11.5px;color:var(--text3)">${all.length} registro${all.length !== 1 ? 's' : ''} · ${d} tratado${d !== 1 ? 's' : ''}${e ? ' · ' + e + ' vencido' + (e > 1 ? 's' : '') : ''}${pr ? ' · ' + pr + ' prorrogado' + (pr > 1 ? 's' : '') : ''}</div>
      </div>
      <div class="rank-score">${all.length ? Math.round(d / all.length * 100) : 0}%</div></div>`;
  }).join('') || noData('Sem dados.');
}

/* Leva direto para a lista filtrada nos vencidos. */
function irParaVencidos() {
  S.filter = 'vencido';
  goPage('pontos');
  setTimeout(() => {
    document.querySelectorAll('#page-pontos .pill-tab').forEach(b => b.classList.remove('active'));
    const bt = [...document.querySelectorAll('#page-pontos .pill-tab')]
      .find(b => /vencid/i.test(b.textContent));
    if (bt) bt.classList.add('active');
    renderPontos('vencido');
  }, 60);
}

/* ══════════ DASH PESQUISA ══════════ */
function surveyStatsFor(responses, themes) {
  return themes.map(t => {
    let sum = 0, count = 0, pos = 0;
    responses.forEach(r => (t.questions || []).forEach((q, qi) => {
      const a = r.answers[t.id + '_' + qi];
      if (a !== undefined) { sum += SCALE_VAL[a]; count++; if (a <= 1) pos++; }
    }));
    const responders = responses.filter(r => (t.questions || []).some((q, qi) => r.answers[t.id + '_' + qi] !== undefined)).length;
    return { id: t.id, icon: t.icon, label: t.label, avg: count ? sum / count : 0, count, responders, sat: count ? Math.round(pos / count * 100) : 0 };
  }).filter(t => t.count > 0);
}
function renderSurvDash() {
  const cds = dashCds();
  const res = M.survey_responses.filter(r => cds.includes(r.cd));
  const ver = currentVersion();
  const stats = surveyStatsFor(res, ver ? ver.themes : []);
  if (!res.length || !stats.length) {
    $('surv-empty').classList.remove('hidden'); $('surv-charts').classList.add('hidden');
    $('surv-kpis').innerHTML = `<div class="kpi-card dark"><div class="kpi-val">0</div><div class="kpi-lbl">Respostas recebidas</div></div>
      <div class="kpi-card light"><div class="kpi-val">—</div><div class="kpi-lbl">Média geral</div></div>
      <div class="kpi-card light"><div class="kpi-val">—</div><div class="kpi-lbl">Satisfação geral</div></div>`;
    return;
  }
  $('surv-empty').classList.add('hidden'); $('surv-charts').classList.remove('hidden');
  const tc = stats.reduce((a, s) => a + s.count, 0);
  const avg = stats.reduce((a, s) => a + s.avg * s.count, 0) / tc;
  const sat = Math.round(stats.reduce((a, s) => a + s.sat * s.count, 0) / tc);
  const sorted = [...stats].sort((a, b) => b.avg - a.avg);
  const emps = M.employees.filter(e => cds.includes(e.cd) && e.active !== false).length;
  $('surv-kpis').innerHTML = `
    <div class="kpi-card dark"><div class="kpi-val">${res.length}</div><div class="kpi-lbl">Respostas recebidas</div></div>
    <div class="kpi-card light"><div class="kpi-val">${emps ? Math.round(res.length / emps * 100) : 0}%</div><div class="kpi-lbl">Adesão</div></div>
    <div class="kpi-card light"><div class="kpi-val">${avg.toFixed(1)}</div><div class="kpi-lbl">Média geral (1–5)</div></div>
    <div class="kpi-card light"><div class="kpi-val">${sat}%</div><div class="kpi-lbl">Satisfação geral</div></div>
    <div class="kpi-card light"><div class="kpi-val sm" style="color:var(--red)">${esc(sorted[sorted.length - 1].label)}</div><div class="kpi-lbl">Mais crítico</div></div>
    <div class="kpi-card light"><div class="kpi-val sm" style="color:var(--green)">${esc(sorted[0].label)}</div><div class="kpi-lbl">Mais positivo</div></div>`;

  $('surv-bar').innerHTML = barChart(
    stats.map(s => ({ valor: s.avg, rotulo: esc(s.label),
      cor: s.avg >= 4 ? '#16a34a' : s.avg >= 3 ? '#d97706' : '#dc2626' })),
    { escala: 5, decimal: true, vazio: 'Nenhuma resposta ainda.' });
  $('surv-donuts').innerHTML = stats.map(s => donut(s.sat, `${temaIco(s.icon, 14)} ${esc(s.label)}`, `${s.responders} respondente${s.responders !== 1 ? 's' : ''}`)).join('');
  const maxAvg = Math.max(...sorted.map(s => s.avg));
  $('surv-rank').innerHTML = sorted.map((s, i) => rankRow(i + 1, `${temaIco(s.icon, 14)} ${esc(s.label)}`,
    i === 0 ? '<span class="badge badge-green">Melhor</span>' : i === sorted.length - 1 ? '<span class="badge badge-red">Crítico</span>' : '<span class="badge badge-orange">Médio</span>',
    Math.round(s.avg / maxAvg * 100), s.avg.toFixed(1))).join('');

  // Evolução entre rodadas
  const rounds = M.survey_rounds.filter(r => cds.includes(r.cd)).sort((a, b) => toMs(a.created_at) - toMs(b.created_at));
  if (rounds.length < 2) {
    $('surv-hist').innerHTML = noData('A comparação aparece a partir da segunda rodada concluída.');
  } else {
    const series = ver.themes.map(t => {
      const pts = rounds.map(rd => {
        const rr = res.filter(r => r.round_id === rd.id);
        const st = surveyStatsFor(rr, [t])[0];
        return st ? st.avg : null;
      });
      return { icon: t.icon, label: t.label, pts };
    }).filter(s => s.pts.some(p => p !== null));
    const w = 180, h = 44;
    $('surv-hist').innerHTML = series.map(s => {
      const valid = s.pts.map((p, i) => ({ p, i })).filter(x => x.p !== null);
      const poly = valid.map(x => `${(x.i / Math.max(1, s.pts.length - 1)) * w},${((5 - x.p) / 4) * h}`).join(' ');
      const dots = valid.map(x => `<circle cx="${(x.i / Math.max(1, s.pts.length - 1)) * w}" cy="${((5 - x.p) / 4) * h}" r="3.5" fill="#0f5bbf"/>`).join('');
      const last = valid[valid.length - 1];
      return `<div class="spark-row" style="display:flex;align-items:center;gap:10px;margin-bottom:10px">
        <div style="font-size:12.5px;font-weight:600;color:var(--blue);width:95px;flex-shrink:0">${temaIco(s.icon, 14)} ${esc(s.label)}</div>
        <svg width="${w}" height="${h + 8}" style="flex:1">
          <polyline points="${poly}" fill="none" stroke="#3a8ee6" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>${dots}</svg>
        <div style="font-size:12.5px;font-weight:700;color:var(--blue2);width:32px;text-align:right">${last.p.toFixed(1)}</div></div>`;
    }).join('');
  }

  const sugs = res.filter(r => r.suggestion).sort((a, b) => toMs(b.created_at) - toMs(a.created_at));
  $('surv-feed').innerHTML = sugs.length ? sugs.slice(0, 15).map(r =>
    `<div class="sug-item"><div class="sug-dot"></div><div>
      <div class="sug-text">"${esc(r.suggestion)}"</div>
      <div class="sug-meta">${fmtDate(r.created_at)} · ${esc(r.cd)}</div></div></div>`).join('')
    : noData('Nenhuma sugestão registrada ainda.');
}

/* ══════════ DASH VOTAÇÃO ══════════ */
function activeElectionForDash() {
  const cds = dashCds();
  return M.elections.filter(e => cds.includes(e.cd) && e.status === 'open')[0]
      || M.elections.filter(e => cds.includes(e.cd)).sort((a, b) => toMs(b.created_at) - toMs(a.created_at))[0] || null;
}
function renderVoteDash() {
  const el = activeElectionForDash();
  if (!el) {
    $('vote-kpis').innerHTML = `<div class="kpi-card dark"><div class="kpi-val">0</div><div class="kpi-lbl">Nenhuma eleição</div></div>`;
    ['vote-bar', 'vote-turnout'].forEach(i => $(i).innerHTML = noData('Nenhuma eleição cadastrada para este CD.'));
    $('vote-tbody').innerHTML = '';
    return;
  }
  const cands = candidatesOf(el.id), tally = tallyFor(el.id);
  const votes = validVotes(el.id);
  const emps = M.employees.filter(e => e.cd === el.cd && e.active !== false);
  const pct = emps.length ? Math.round(votes.length / emps.length * 100) : 0;
  $('vote-kpis').innerHTML = `
    <div class="kpi-card dark"><div class="kpi-val">${votes.length}</div><div class="kpi-lbl">Votos válidos</div></div>
    <div class="kpi-card light"><div class="kpi-val">${emps.length}</div><div class="kpi-lbl">Colaboradores aptos</div></div>
    <div class="kpi-card light"><div class="kpi-val">${pct}%</div><div class="kpi-lbl">Adesão</div></div>
    <div class="kpi-card light"><div class="kpi-val">${cands.length}</div><div class="kpi-lbl">Candidatos</div></div>
    <div class="kpi-card light"><div class="kpi-val sm">${el.status === 'open' ? 'Aberta' : 'Encerrada'}</div><div class="kpi-lbl">${esc(el.title)}</div></div>`;

  const max = Math.max(...Object.values(tally), 1);
  $('vote-bar').innerHTML = barChart(
    [...cands].sort((a, b) => (tally[b.id] || 0) - (tally[a.id] || 0))
      .map(c => ({ valor: tally[c.id] || 0, rotulo: esc(c.name.split(' ')[0]) })),
    { vazio: 'Nenhum candidato cadastrado.' });

  $('vote-turnout').innerHTML = SHIFTS.map(sh => {
    const e = emps.filter(x => x.shift === sh);
    const v = votes.filter(x => x.voter_shift === sh).length;
    const p = e.length ? Math.round(v / e.length * 100) : 0;
    return donut(p, esc(sh), `${v} de ${e.length} votaram`);
  }).join('');

  S._voteElection = el;
  renderVoteTable();
}
/* Modo vidro: preferencia visual de quem olha, nao do sistema.
   Fica no proprio navegador para nao virar configuracao compartilhada. */
const VIDRO_CHAVE = 'voz_modo_vidro';
function aplicarVidro(on) {
  document.documentElement.setAttribute('data-vidro', on ? 'on' : 'off');
  try { localStorage.setItem(VIDRO_CHAVE, on ? '1' : '0'); } catch (e) {}
}
function alternarVidro() {
  aplicarVidro(document.documentElement.getAttribute('data-vidro') !== 'on');
}
(function () {
  let on = false;
  try { on = localStorage.getItem(VIDRO_CHAVE) === '1'; } catch (e) {}
  if (document.documentElement) aplicarVidro(on);
})();

/* A barra de atalhos é sticky; rolar direto para a âncora esconde
   o título atrás dela. Descontar a altura resolve. */
function irSecao(el, id) {
  const alvo = $(id), barra = $('log-saltos');
  if (!alvo) return false;
  const alto = barra ? barra.getBoundingClientRect().height + 10 : 0;
  window.scrollTo({ top: alvo.getBoundingClientRect().top + window.pageYOffset - alto, behavior: 'smooth' });
  if (barra) barra.querySelectorAll('.atalhos a').forEach(a => a.classList.toggle('on', a === el));
  if (id === 'log-metodo') alvo.open = true;
  return false;
}

const LINHAS_PAGINA = 25;

function maisLinhas(id) {
  S['_mais_' + id] = (S['_mais_' + id] || 0) + 60;
  (id === 'vote' ? renderVoteTable : renderPartTable)();
}

function renderVoteTable() {
  const el = S._voteElection; if (!el) return;
  const q = ($('vote-search').value || '').toLowerCase().trim();
  const st = $('vote-status-filter').value;
  const votes = participationOf(el.id);
  const emps = M.employees.filter(e => e.cd === el.cd && e.active !== false);
  const todas = emps.map(e => {
    const v = votes.find(x => x.voter_matricula === e.matricula && x.status === 'valid');
    const cancelled = votes.find(x => x.voter_matricula === e.matricula && x.status === 'cancelled');
    return { emp: e, vote: v, cancelled: !!cancelled };
  });
  // contagem no topo: é o que a supervisão olha antes da lista
  const nVotou = todas.filter(r => r.vote).length;
  const cont = $('vote-contagem');
  if (cont) cont.innerHTML = `
    <button class="chip-cont ${st === 'todos' ? 'on' : ''}" onclick="filtroVoto('todos')">Todos <b>${todas.length}</b></button>
    <button class="chip-cont verde ${st === 'votou' ? 'on' : ''}" onclick="filtroVoto('votou')">Já votaram <b>${nVotou}</b></button>
    <button class="chip-cont cinza ${st === 'falta' ? 'on' : ''}" onclick="filtroVoto('falta')">Faltam <b>${todas.length - nVotou}</b></button>`;

  let rows = todas;
  if (q) rows = rows.filter(r => r.emp.matricula.toLowerCase().includes(q) || r.emp.name.toLowerCase().includes(q));
  if (st === 'votou') rows = rows.filter(r => r.vote);
  if (st === 'falta') rows = rows.filter(r => !r.vote);
  rows.sort((a, b) => (b.vote ? toMs(b.vote.created_at) : 0) - (a.vote ? toMs(a.vote.created_at) : 0));

  const total = rows.length;
  const limite = LINHAS_PAGINA + (S._mais_vote || 0);
  const cortou = total > limite;
  rows = rows.slice(0, limite);
  const rodape = $('vote-rodape');
  if (rodape) rodape.innerHTML = cortou
    ? `Mostrando ${rows.length} de ${total}. <button class="link-btn" onclick="maisLinhas('vote')">Mostrar mais 60</button>`
    : (total ? `${total} ${total === 1 ? 'colaborador' : 'colaboradores'}.` : '');

  $('vote-tbody').innerHTML = rows.length ? rows.map(r => `
    <tr>
      <td><strong>${esc(r.emp.matricula)}</strong></td>
      <td>${esc(r.emp.name)}</td>
      <td style="font-size:12px;color:var(--text2)">${esc(r.emp.shift)}</td>
      <td>${r.vote ? '<span class="badge badge-green">Votou</span>' : '<span class="badge badge-gray">Falta votar</span>'}
        ${r.cancelled ? '<span class="badge badge-orange" style="margin-left:4px">Revotou</span>' : ''}</td>
      <td style="font-size:12px;color:var(--text3);white-space:nowrap">${r.vote ? fmtDate(r.vote.created_at) : '—'}</td>
      <td>${r.vote && isAdmin() && el.status === 'open' && !r.cancelled
        ? `<button class="btn-ghost" onclick="openCancelVote('${r.vote.id}')">↩ Cancelar</button>` : ''}</td>
    </tr>`).join('')
    : `<tr><td colspan="6" class="td-vazio">${
        ($('vote-search').value || '').trim()
          ? 'Nenhum colaborador com esse nome ou matrícula neste CD.'
          : $('vote-status-filter').value === 'falta'
            ? 'Todos os aptos já votaram.'
            : 'Ninguém votou ainda nesta eleição.'}</td></tr>`;
}
function filtroVoto(v) {
  $('vote-status-filter').value = v;
  S._mais_vote = 0;
  renderVoteTable();
}

function openCancelVote(voteId) {
  const all = participationOf(S._voteElection ? S._voteElection.id : null);
  const v = all.find(x => x.id === voteId) || byId(M.votes, voteId); if (!v) return;
  const prev = all.find(x => x.voter_matricula === v.voter_matricula && x.status === 'cancelled');
  if (prev) { toast('Este colaborador já teve um voto cancelado nesta eleição.', 'orange'); return; }
  S._cancelVoteId = voteId;
  $('cv-preview').innerHTML = `<div class="cb-label">Colaborador</div>
    <div style="font-weight:700;color:var(--blue);margin:3px 0">${esc(v.voter_name)} (${esc(v.voter_matricula)})</div>
    <div style="font-size:.85rem;color:var(--text2)">${esc(v.voter_shift)} · votou em ${fmtDate(v.created_at)}</div>`;
  $('cv-reason').value = ''; $('cv-char').textContent = '0 / 200'; $('cv-btn').disabled = true;
  openModal('modal-cancel-vote');
  setTimeout(() => $('cv-reason').focus(), 100);
}
async function confirmCancelVote() {
  const reason = $('cv-reason').value.trim();
  if (reason.length < 10) return;
  try {
    if (DB.online) {
      await DB.rpc('cancel_vote', { p_participation: S._cancelVoteId, p_reason: reason });
      await refreshVoteCache();
    } else {
      const patch = { status: 'cancelled', cancelled_at: Date.now(), cancelled_by: S.user.name, cancel_reason: reason };
      await DB.update('votes', S._cancelVoteId, patch);
      Object.assign(byId(M.votes, S._cancelVoteId), patch);
    }
  } catch (e) { toast(e.message, 'red'); return; }
  closeModal('modal-cancel-vote'); renderVoteDash(); renderHome();
  toast('Voto cancelado. O colaborador já pode votar novamente.', 'orange');
}

/* ══════════ ELEIÇÕES ══════════ */
function renderElections() {
  const cd = currentCd();
  const el = openElection(cd);
  const admin = isAdmin();
  $('election-actions').innerHTML = !admin ? '' : (el
    ? `<button class="btn-ghost" onclick="openCandModal()">Adicionar candidato</button>
       <button class="btn-primary shrink sm danger" onclick="closeElection('${el.id}')">Encerrar eleição</button>`
    : `<button class="btn-primary shrink sm" onclick="createElection('${esc(cd)}')">Abrir eleição</button>`);

  if (!el) {
    $('election-current').innerHTML = `<div class="period-card"><div class="period-head">
      <div><div class="period-title">Nenhuma eleição aberta</div>
      <div class="period-meta">${esc(cd)}${admin ? ' · use o botão acima para abrir uma nova eleição' : ''}</div></div></div></div>`;
  } else {
    const cands = candidatesOf(el.id), tally = tallyFor(el.id);
    const votes = validVotes(el.id).length;
    const emps = M.employees.filter(e => e.cd === el.cd && e.active !== false).length;
    const days = Math.floor((Date.now() - toMs(el.created_at)) / DAY);
    const quorum = el.quorum_pct == null ? 50 : el.quorum_pct;
    const adesao = emps ? Math.round(votes / emps * 100) : 0;
    $('election-current').innerHTML = `<div class="period-card open">
      <div class="period-head">
        <div><div class="period-title">${esc(el.title)}</div>
        <div class="period-meta">${esc(el.cd)} · aberta há ${days} dia${days !== 1 ? 's' : ''} · desde ${fmtDateFull(el.created_at)}</div></div>
        <span class="badge badge-green"> Em andamento</span>
      </div>
      <div class="countdown">
        <div class="cd-box"><div class="cd-num">${votes}</div><div class="cd-lbl">Votos</div></div>
        <div class="cd-box"><div class="cd-num">${emps}</div><div class="cd-lbl">Aptos</div></div>
        <div class="cd-box"><div class="cd-num ${adesao >= quorum ? 'ok' : 'baixo'}">${adesao}%</div><div class="cd-lbl">Adesão</div></div>
        <div class="cd-box"><div class="cd-num">${cands.length}</div><div class="cd-lbl">Candidatos</div></div>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${adesao}%"></div></div>
      <div class="quorum-nota ${adesao >= quorum ? 'ok' : ''}">${adesao >= quorum
        ? `${ico('check', 12)} Quórum de ${quorum}% atingido.`
        : `${ico('alerta', 12)} Quórum de ${quorum}% ainda não atingido — faltam ${Math.max(0, Math.ceil(emps * quorum / 100) - votes)} voto${Math.ceil(emps * quorum / 100) - votes !== 1 ? 's' : ''}. Dá para encerrar assim mesmo, mas fica registrado.`}</div>
      <div style="margin-top:1.25rem">
        ${cands.length ? cands.map(c => `<div class="list-item" style="margin-bottom:7px">
          <div class="list-avatar emp">${esc(initials(c.name))}</div>
          <div class="list-body"><div class="list-name">${esc(c.name)}</div>
          <div class="list-meta">${esc(c.shift)} · ${esc(c.sector || '')} · ${ico('urna',12)} ${tally[c.id] || 0} voto${(tally[c.id] || 0) !== 1 ? 's' : ''}</div></div>
          ${admin ? `<button class="btn-ghost danger" onclick="openExclude('${c.id}')">${ico('lixeira', 13)} Remover</button>` : ''}
        </div>`).join('') : noData('Nenhum candidato cadastrado. Use "Adicionar candidato".')}
      </div>
    </div>`;
  }

  const hist = M.elections.filter(e => dashCds().includes(e.cd) && e.status === 'closed').sort((a, b) => toMs(b.closed_at) - toMs(a.closed_at));
  $('election-history').innerHTML = hist.length ? hist.map(e => `
    <div class="hist-card">
      <div class="hist-head"><div><div class="hist-title">${esc(e.title)}</div>
        <div class="hist-meta">${esc(e.cd)} · ${fmtDateFull(e.created_at)} a ${fmtDateFull(e.closed_at)} · ${e.total_votes || 0} votos</div></div>
        <span class="badge ${e.quorum_ok === false ? 'badge-orange' : 'badge-gray'}">${
          e.quorum_ok === false ? 'Encerrada sem quórum' : 'Encerrada'}</span></div>
      ${e.turnout_pct != null ? `<div class="quorum-nota ${e.quorum_ok === false ? '' : 'ok'}">
        Adesão de ${e.turnout_pct}% (${e.total_votes || 0} de ${e.aptos || 0} aptos) · quórum de ${e.quorum_pct == null ? 50 : e.quorum_pct}%</div>` : ''}
      ${(e.winners || []).map(w => `<div class="winner-row"><span class="winner-medal">${ico('trofeu', 15)}</span>
        <div><div class="winner-name">${esc(w.name)}${seloDesempate(w)}</div>
        <div class="winner-meta">${esc(w.shift)} · ${w.votes} voto${w.votes !== 1 ? 's' : ''}</div>${seloDesempate(w, true)}</div></div>`).join('')}
    </div>`).join('') : noData('Nenhuma eleição encerrada ainda.');
}
async function createElection(cd) {
  const title = `Eleição ${quarterLabel(Date.now())}`;
  const rec = await DB.insert('elections', { cd, title, status: 'open', closed_at: null, winners: [], total_votes: 0 });
  M.elections.push(rec);
  renderElections(); renderVoteDash(); renderHome();
  toast('Eleição aberta! Agora cadastre os candidatos.', 'green');
}
/* Um porta-voz escolhido pela gestao precisa aparecer como tal
   em toda parte onde o nome dele aparece. */
function seloDesempate(w, comMotivo) {
  if (!w || !w.tie_break) return '';
  const t = w.tie_break;
  if (!comMotivo) return `<span class="winner-tb">${ico('alerta', 10)} Desempate</span>`;
  return `<div class="winner-motivo">Empate de ${t.tied} candidatos com ${w.votes} voto${w.votes !== 1 ? 's' : ''}. `
    + `Decisão de ${esc(t.by || 'gestão')}: ${esc(t.reason || '')}</div>`;
}

/* Turnos em que o primeiro lugar esta empatado.
   Empate nao e desempatado pelo sistema: quem decide e a gestao,
   com motivo registrado junto do eleito. */
function empatesDe(id) {
  const cands = candidatesOf(id), tally = tallyFor(id);
  return uniq(cands.map(c => c.shift)).map(sh => {
    const doTurno = cands.filter(c => c.shift === sh)
      .map(c => ({ ...c, votes: tally[c.id] || 0 }));
    const topo = Math.max(0, ...doTurno.map(c => c.votes));
    const empatados = doTurno.filter(c => c.votes === topo);
    return { shift: sh, votes: topo, candidates: empatados };
  }).filter(e => e.votes > 0 && e.candidates.length > 1)
    .sort((a, b) => SHIFTS.indexOf(a.shift) - SHIFTS.indexOf(b.shift));
}

/* Vencedor de cada turno quando nao ha empate pendente.
   decisoes: { '1º Turno': { candidate, reason } } */
function apurarVencedores(id, decisoes) {
  const cands = candidatesOf(id), tally = tallyFor(id), out = [];
  SHIFTS.forEach(sh => {
    const doTurno = cands.filter(c => c.shift === sh)
      .map(c => ({ ...c, votes: tally[c.id] || 0 }));
    if (!doTurno.length) return;
    const topo = Math.max(...doTurno.map(c => c.votes));
    if (topo <= 0) return;
    const empatados = doTurno.filter(c => c.votes === topo);
    let eleito = empatados[0], tb = null;
    if (empatados.length > 1) {
      const d = (decisoes || {})[sh];
      const escolhido = d && empatados.find(c => c.id === d.candidate);
      if (!escolhido) return;                 // sem decisao, turno fica vago
      eleito = escolhido;
      tb = { by: S.user ? S.user.name : 'Administrador', reason: d.reason,
             tied: empatados.length, at: new Date().toISOString() };
    }
    const w = { id: eleito.id, name: eleito.name, shift: sh,
                sector: eleito.sector, votes: topo };
    if (tb) w.tie_break = tb;
    out.push(w);
  });
  return out;
}

function closeElection(id) {
  const empates = empatesDe(id);
  if (empates.length) { abrirDesempate(id, empates); return; }
  pedirConfirmacaoEncerrar(id, null);
}

/* Uma confirmação só, que já diz tudo que o gestor precisa saber
   antes de clicar: o que vai acontecer e se o quórum foi atingido. */
function pedirConfirmacaoEncerrar(id, decisoes) {
  const a = adesaoDe(id);
  const baixo = a.adesao < a.quorum;
  const texto =
    (decisoes ? 'Os porta-vozes serão registrados, incluindo os turnos decididos pela gestão. '
              : 'Os votos serão apurados e os mais votados de cada turno serão registrados como porta-vozes. ')
    + 'Esta ação não pode ser desfeita.'
    + (baixo
        ? `<div class="quorum-nota" style="margin-top:.9rem">Votaram <strong>${a.votos} de ${a.aptos}</strong> `
          + `colaboradores aptos — <strong>${a.adesao}%</strong>, abaixo do quórum de ${a.quorum}%. `
          + `Encerrando agora, o histórico vai registrar que o quórum não foi atingido. `
          + `Se preferir, cancele e deixe a eleição aberta por mais tempo.</div>`
        : `<div class="quorum-nota ok" style="margin-top:.9rem">Adesão de ${a.adesao}% `
          + `(${a.votos} de ${a.aptos} aptos) — quórum de ${a.quorum}% atingido.</div>`);
  confirmAction(baixo ? 'Encerrar sem quórum?' : 'Encerrar eleição', texto,
    () => encerrarDeFato(id, decisoes, true), true);
}

/* Tela de desempate: um bloco por turno empatado, cada um com
   os candidatos e o motivo da escolha. */
function abrirDesempate(id, empates) {
  S._desempate = { id, empates, escolhas: {} };
  $('des-intro').innerHTML = `A apuração terminou com empate em <strong>${empates.length} turno${empates.length > 1 ? 's' : ''}</strong>. `
    + `O sistema não escolhe por conta própria: indique quem assume e registre o motivo. `
    + `A decisão fica gravada junto do eleito e aparece no histórico da eleição.`;
  $('des-corpo').innerHTML = empates.map((e, i) => `
    <div class="des-bloco" id="des-bloco-${i}">
      <div class="des-turno">${esc(e.shift)}<span class="des-empate">${e.candidates.length} candidatos com ${e.votes} voto${e.votes !== 1 ? 's' : ''}</span></div>
      <div class="des-opcoes">
        ${e.candidates.map(c => `
          <label class="des-op">
            <input type="radio" name="des-${i}" value="${c.id}" onchange="escolherDesempate(${i}, '${c.id}')">
            <span class="des-av">${esc(initials(c.name))}</span>
            <span><span class="des-nome">${esc(c.name)}</span>
            <span class="des-meta">${esc(c.sector || '—')}</span></span>
          </label>`).join('')}
      </div>
      <textarea class="form-input" id="des-motivo-${i}" rows="2" maxlength="200"
        placeholder="Por que esta pessoa assume o turno? (mínimo 10 caracteres)"
        oninput="escolherDesempate(${i})"></textarea>
    </div>`).join('');
  $('des-btn').disabled = true;
  openModal('modal-desempate');
}

function escolherDesempate(i, candId) {
  const d = S._desempate; if (!d) return;
  const sh = d.empates[i].shift;
  const atual = d.escolhas[sh] || {};
  if (candId) atual.candidate = candId;
  atual.reason = ($('des-motivo-' + i).value || '').trim();
  d.escolhas[sh] = atual;
  const completo = d.empates.every(e => {
    const x = d.escolhas[e.shift];
    return x && x.candidate && (x.reason || '').length >= 10;
  });
  $('des-btn').disabled = !completo;
}

function confirmDesempate() {
  const d = S._desempate; if (!d) return;
  closeModal('modal-desempate');
  pedirConfirmacaoEncerrar(d.id, d.escolhas);
}

/* Adesao da eleicao: votos validos sobre colaboradores ativos do CD. */
function adesaoDe(id) {
  const el = byId(M.elections, id); if (!el) return { adesao: 0, aptos: 0, votos: 0, quorum: 50 };
  const aptos = M.employees.filter(e => e.cd === el.cd && e.active !== false).length;
  const votos = validVotes(id).length;
  return { adesao: aptos ? Math.round(votos * 100 / aptos) : 0, aptos, votos,
           quorum: el.quorum_pct == null ? 50 : el.quorum_pct };
}

async function encerrarDeFato(id, decisoes, semQuorum) {
  const el = byId(M.elections, id); if (!el) return;
  const winners = apurarVencedores(id, decisoes);
  const a = adesaoDe(id);
  /* A confirmação já avisou sobre o quórum; isto aqui é só rede de
     segurança para chamadas que não passaram por ela. */
  if (!semQuorum && a.adesao < a.quorum) { pedirConfirmacaoEncerrar(id, decisoes); return; }
  try {
    if (DB.online) {
      await DB.rpc('close_election', { p_election: id, p_tiebreaks: decisoes || {},
                                       p_sem_quorum: !!semQuorum });
      M.elections = await DB.select('elections');
      await refreshVoteCache();
    } else {
      const patch = { status: 'closed', closed_at: Date.now(), winners,
                      total_votes: a.votos, aptos: a.aptos,
                      turnout_pct: a.adesao, quorum_ok: a.adesao >= a.quorum };
      await DB.update('elections', id, patch);
      Object.assign(el, patch);
    }
  } catch (e) {
    toast(mensagemEncerramento(e), 'red');
    return;
  }
  renderElections(); renderVoteDash(); renderHome();
  const n = (byId(M.elections, id) || { winners }).winners || winners;
  toast(n.length ? `Eleição encerrada! ${n.length} porta-voz(es) eleito(s).` : 'Eleição encerrada sem votos.', 'green');
}

/* Os erros do banco vem com o turno colado: EMPATE_PENDENTE:2º Turno */
function mensagemEncerramento(e) {
  const m = String(e.message || e);
  const turno = m.includes(':') ? m.split(':').slice(1).join(':').trim() : '';
  if (m.startsWith('EMPATE_PENDENTE'))   return `Ainda há empate em ${turno}. Recarregue a página — podem ter entrado votos novos.`;
  if (m.startsWith('MOTIVO_CURTO'))      return `O motivo do desempate em ${turno} precisa de pelo menos 10 caracteres.`;
  if (m.startsWith('DESEMPATE_INVALIDO'))return `A pessoa escolhida em ${turno} não está entre os empatados. Recarregue e tente de novo.`;
  if (m.startsWith('ELEICAO_NAO_ABERTA'))return 'Esta eleição já foi encerrada.';
  if (m.startsWith('SEM_QUORUM')) {
    const [, ad, qu] = m.split(':');
    return `Participação de ${ad}%, abaixo do quórum de ${qu}%. Recarregue a página e tente de novo.`;
  }
  if (m.startsWith('SEM_PERMISSAO'))     return 'Apenas o administrador pode encerrar a eleição.';
  // A versao com desempate so existe depois do script 18.
  if (/PGRST202|Could not find the function|does not exist/i.test(m))
    return 'O banco ainda está na versão antiga: rode o script 18-desempate-pela-gestao.sql no Supabase antes de encerrar.';
  return m;
}

function openCandModal() {
  const cd = currentCd();
  const el = openElection(cd); if (!el) return;
  const taken = candidatesOf(el.id).map(c => c.matricula);
  const opts = M.employees.filter(e => e.cd === cd && e.active !== false && !taken.includes(e.matricula))
    .map(e => ({ value: e.id, label: `${e.name} — ${e.shift} · ${e.sector}` }));
  if (!opts.length) { toast('Nenhum colaborador disponível para candidatura.', 'orange'); return; }
  fillSelect('cand-employee', opts);
  openModal('modal-candidate');
}
async function submitCandidate() {
  const cd = currentCd();
  const el = openElection(cd); if (!el) return;
  const emp = byId(M.employees, $('cand-employee').value); if (!emp) return;
  const rec = await DB.insert('candidates', {
    election_id: el.id, cd, matricula: emp.matricula, name: emp.name,
    shift: emp.shift, sector: emp.sector, employee_id: emp.id,
  });
  M.candidates.push(rec);
  closeModal('modal-candidate'); renderElections(); renderVoteDash(); renderHome();
  toast(emp.name + ' adicionado(a) como candidato!', 'green');
}
function openExclude(candId) {
  const c = byId(M.candidates, candId); if (!c) return;
  S._exclId = candId;
  const v = tallyFor(c.election_id)[candId] || 0;
  $('excl-preview').innerHTML = `<div class="vote-modal-avatar">${esc(initials(c.name))}</div>
    <div><div class="vote-modal-name">${esc(c.name)}</div>
    <div class="vote-modal-meta">${esc(c.shift)} · ${esc(c.sector || '')}</div>
    <div style="font-size:12px;color:var(--blue2);margin-top:4px">${ico('urna',12)} ${v} voto${v !== 1 ? 's' : ''}</div></div>`;
  /* Quem votou nele nao vota de novo. Deixar votar revelaria em
     quem a pessoa tinha votado, que e justo o que a urna esconde. */
  $('excl-aviso').innerHTML = v > 0
    ? `<strong>${v} pessoa${v > 1 ? 's já votaram' : ' já votou'} neste candidato</strong> e não poderá votar de novo. `
      + `Liberar esses votos revelaria quem tinha votado nele, que é exatamente o que o voto secreto impede.`
    : '';
  $('excl-aviso').classList.toggle('hidden', v === 0);
  $('excl-reason').value = ''; $('excl-char').textContent = '0 / 200'; $('excl-btn').disabled = true;
  openModal('modal-excluir');
  setTimeout(() => $('excl-reason').focus(), 100);
}
async function confirmExclude() {
  const reason = $('excl-reason').value.trim();
  const c = byId(M.candidates, S._exclId);
  if (!c || reason.length < 10) return;
  const v = tallyFor(c.election_id)[c.id] || 0;
  const rec = await DB.insert('exclusion_log', {
    candidate_id: c.id, name: c.name, matricula: c.matricula, shift: c.shift,
    sector: c.sector, cd: c.cd, votes: v, reason,
    excluded_by: S.user.name, election_id: c.election_id,
  });
  M.exclusion_log.push(rec);
  // Os votos do candidato somem da apuração junto com ele:
  // online, a FK on delete cascade remove; offline, marcamos como anulados.
  if (!DB.online) {
    for (const vt of M.votes.filter(x => x.candidate_id === c.id && x.status === 'valid')) {
      await DB.update('votes', vt.id, { status: 'void', cancel_reason: 'Candidato excluído: ' + reason });
      vt.status = 'void';
    }
  }
  await DB.remove('candidates', c.id);
  if (DB.online) await refreshVoteCache();
  M.candidates = M.candidates.filter(x => x.id !== c.id);
  closeModal('modal-excluir'); renderElections(); renderVoteDash(); renderHome();
  toast(c.name + ' removido(a) da eleição.', 'orange');
}

/* ══════════ RODADAS DE PESQUISA ══════════ */
function renderRounds() {
  const cd = currentCd();
  const rd = openRound(cd);
  const admin = isAdmin();
  $('round-actions').innerHTML = !admin ? '' : (rd
    ? `<button class="btn-primary shrink sm danger" onclick="closeRound('${rd.id}')">Encerrar rodada</button>`
    : `<button class="btn-primary shrink sm" onclick="createRound('${esc(cd)}')">Abrir rodada</button>`);

  if (!rd) {
    const last = M.survey_rounds.filter(r => r.cd === cd && r.status === 'closed').sort((a, b) => toMs(b.closed_at) - toMs(a.closed_at))[0];
    const nextIn = last ? Math.max(0, Math.ceil((toMs(last.closed_at) + 90 * DAY - Date.now()) / DAY)) : null;
    $('round-current').innerHTML = `<div class="period-card"><div class="period-head">
      <div><div class="period-title">Nenhuma rodada aberta</div>
      <div class="period-meta">${esc(cd)}${nextIn !== null ? ' · próxima sugerida em ~' + nextIn + ' dias' : ''}</div></div></div>
      ${nextIn !== null ? `<div class="countdown"><div class="cd-box"><div class="cd-num">${nextIn}</div><div class="cd-lbl">Dias</div></div></div>` : ''}
    </div>`;
  } else {
    const days = Math.max(0, Math.ceil((toMs(rd.ends_at) - Date.now()) / DAY));
    const total = Math.ceil((toMs(rd.ends_at) - toMs(rd.created_at)) / DAY);
    const pctTime = Math.min(100, Math.round((total - days) / total * 100));
    const n = M.survey_responses.filter(r => r.round_id === rd.id).length;
    const emps = M.employees.filter(e => e.cd === rd.cd && e.active !== false).length;
    $('round-current').innerHTML = `<div class="period-card open">
      <div class="period-head">
        <div><div class="period-title">${esc(rd.title)}</div>
        <div class="period-meta">${esc(rd.cd)} · versão de temas V${rd.theme_version} · aberta em ${fmtDateFull(rd.created_at)}</div></div>
        <span class="badge ${days <= 7 ? 'badge-orange' : 'badge-green'}">${days <= 7 ? 'Encerrando' : 'Aberta'}</span>
      </div>
      <div class="countdown">
        <div class="cd-box"><div class="cd-num">${days}</div><div class="cd-lbl">Dias restantes</div></div>
        <div class="cd-box"><div class="cd-num">${n}</div><div class="cd-lbl">Respostas</div></div>
        <div class="cd-box"><div class="cd-num">${emps}</div><div class="cd-lbl">Aptos</div></div>
        <div class="cd-box"><div class="cd-num">${emps ? Math.round(n / emps * 100) : 0}%</div><div class="cd-lbl">Adesão</div></div>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${pctTime}%"></div></div>
      <div style="font-size:11.5px;color:var(--text3);margin-top:6px">Encerra em ${fmtDateFull(rd.ends_at)}</div>
    </div>`;
  }

  const hist = M.survey_rounds.filter(r => dashCds().includes(r.cd) && r.status === 'closed').sort((a, b) => toMs(b.closed_at) - toMs(a.closed_at));
  $('round-history').innerHTML = hist.length ? hist.map(r => {
    const res = M.survey_responses.filter(x => x.round_id === r.id);
    const ver = M.survey_theme_versions.find(v => v.version === r.theme_version);
    const st = ver ? surveyStatsFor(res, ver.themes) : [];
    const avg = st.length ? st.reduce((a, s) => a + s.avg * s.count, 0) / st.reduce((a, s) => a + s.count, 0) : 0;
    return `<div class="hist-card">
      <div class="hist-head"><div><div class="hist-title">${esc(r.title)}</div>
        <div class="hist-meta">${esc(r.cd)} · ${fmtDateFull(r.created_at)} a ${fmtDateFull(r.closed_at)} · V${r.theme_version}</div></div>
        <div class="flex-gap"><span class="badge badge-blue">${res.length} resposta${res.length !== 1 ? 's' : ''}</span>
        ${avg ? `<span class="badge badge-green">Média ${avg.toFixed(1)}</span>` : ''}</div></div>
    </div>`;
  }).join('') : noData('Nenhuma rodada encerrada ainda.');
}
async function createRound(cd) {
  const ver = currentVersion();
  const rec = await DB.insert('survey_rounds', {
    cd, title: `Pesquisa ${quarterLabel(Date.now())}`, status: 'open',
    ends_at: DB.online ? new Date(Date.now() + 90 * DAY).toISOString() : Date.now() + 90 * DAY,
    closed_at: null, theme_version: ver ? ver.version : 1,
  });
  M.survey_rounds.push(rec);
  renderRounds(); renderHome();
  toast('Rodada de pesquisa aberta por 90 dias!', 'green');
}
function closeRound(id) {
  confirmAction('Encerrar rodada', 'A pesquisa deixará de aceitar respostas. Os resultados ficam preservados no histórico.', async () => {
    const agora = DB.online ? new Date().toISOString() : Date.now();
    await DB.update('survey_rounds', id, { status: 'closed', closed_at: agora });
    Object.assign(byId(M.survey_rounds, id), { status: 'closed', closed_at: agora });
    renderRounds(); renderHome();
    toast('Rodada encerrada.', 'green');
  });
}

/* ══════════ QR CODES ══════════ */
function baseUrl() {
  return (M.settings.base_url || '').trim() || location.href.split('?')[0].split('#')[0];
}
async function saveBaseUrl() {
  M.settings.base_url = $('qr-base-url').value.trim();
  await DB.update('app_settings', 'app', { base_url: M.settings.base_url });
  renderQrList();
}
async function saveLogoUrl() {
  M.settings.logo_url = $('qr-logo-url').value.trim();
  try { await DB.update('app_settings', 'app', { logo_url: M.settings.logo_url }); }
  catch (e) { /* coluna pode não existir ainda — o cartaz usa o texto padrão */ }
}
function qrUrlFor(q) {
  let u = baseUrl();
  if (!u.endsWith('/') && !u.endsWith('.html')) u += '/';
  const p = new URLSearchParams();
  p.set('cd', q.cd);
  if (q.purpose && q.purpose !== 'menu') p.set('acao', q.purpose);
  if (q.sector) p.set('setor', q.sector);
  return u + '?' + p.toString();
}
function renderQrTab() {
  $('qr-base-url').value = M.settings.base_url || '';
  $('qr-logo-url').value = M.settings.logo_url || '';
  fillSelect('qr-cd', scopeCds(), currentCd());
  renderQrList();
  renderFlyerEditor();
}
function renderQrList() {
  const list = M.qr_codes.filter(q => dashCds().includes(q.cd));
  const hasFlyer = !!(M.settings.flyer_image);
  const PURPOSE = { menu: ' Menu completo', ponto: 'Ponto de atenção', pesquisa: 'Pesquisa', voto: 'Votação' };
  $('qr-list').innerHTML = list.length ? list.map(q => {
    const url = qrUrlFor(q);
    let svg = '';
    try { svg = QRCode.toSVG(url, { size: 168 }); }
    catch (e) { svg = '<div style="padding:2rem;color:var(--red);font-size:12px">URL muito longa</div>'; }
    return `<div class="qr-card">
      <button class="btn-icon del qr-del" title="Excluir" onclick="removeQr('${q.id}')">${ico('lixeira', 13)}</button>
      <div class="qr-card-label">${esc(q.label)}</div>
      <div class="qr-card-meta">${esc(q.cd)}${q.sector ? ' · ' + esc(q.sector) : ''}<br>${PURPOSE[q.purpose] || q.purpose}</div>
      <div class="qr-img" id="qrimg-${q.id}">${svg}</div>
      <div class="qr-url">${esc(url)}</div>
      <div class="qr-actions">
        <button class="btn-ghost" onclick="downloadQr('${q.id}')"> PNG</button>
        <button class="btn-ghost" onclick="printQr('${q.id}')"> Padrão</button>
        ${hasFlyer ? `<button class="btn-ghost" onclick="printFlyer('${q.id}')"> Arte</button>
        <button class="btn-ghost" onclick="downloadFlyer('${q.id}')">Arte PNG</button>` : ''}
      </div></div>`;
  }).join('') : emptyBox('qr', 'Nenhum QR Code criado', 'Clique em "+ Novo QR Code" para gerar o primeiro.');
}
function openQrModal() {
  fillSelect('qr-cd', scopeCds(), currentCd());
  $('qr-label').value = ''; $('qr-sector').value = ''; $('qr-purpose').value = 'menu';
  openModal('modal-qr');
}
async function submitQr() {
  const label = $('qr-label').value.trim();
  if (!label) { toast('Informe a identificação do cartaz.', 'orange'); return; }
  const rec = await DB.insert('qr_codes', {
    label, cd: $('qr-cd').value, purpose: $('qr-purpose').value, sector: $('qr-sector').value.trim(),
  });
  M.qr_codes.push(rec);
  closeModal('modal-qr'); renderQrList(); renderFlyerEditor();
  toast('QR Code gerado!', 'green');
}
async function removeQr(id) {
  await DB.remove('qr_codes', id);
  M.qr_codes = M.qr_codes.filter(q => q.id !== id);
  renderQrList();
}
function downloadQr(id) {
  const q = byId(M.qr_codes, id); if (!q) return;
  const cv = QRCode.toCanvas(qrUrlFor(q), { size: 900, margin: 4 });
  const a = document.createElement('a');
  a.href = cv.toDataURL('image/png');
  a.download = 'qrcode-' + q.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
  a.click();
}
function printQr(id) {
  const q = byId(M.qr_codes, id); if (!q) return;
  const url = qrUrlFor(q);
  const svg = QRCode.toSVG(url, { size: 300, dark: '#0a2a6b' });
  const logo = (M.settings.logo_url || '').trim();

  const PURPOSE = {
    menu:     { call: 'FALA AÍ,<br>A GENTE ESCUTA!',        cta: 'ESCANEIE E PARTICIPE' },
    ponto:    { call: 'VIU ALGO<br>PARA MELHORAR?',          cta: 'ESCANEIE E REGISTRE' },
    pesquisa: { call: 'SUA OPINIÃO<br>IMPORTA!',             cta: 'ESCANEIE E RESPONDA' },
    voto:     { call: 'ESCOLHA QUEM<br>VAI TE REPRESENTAR!', cta: 'ESCANEIE E VOTE' },
  };
  const p = PURPOSE[q.purpose] || PURPOSE.menu;

  const BENEFITS = [
    { i: '', t: 'Compartilhe ideias, sugestões e melhorias' },
    { i: '', t: 'Ajuda a tornar nossa operação mais segura e ágil' },
    { i: '', t: 'Suas ideias viram ações que geram resultados reais' },
    { i: '', t: 'Reconhecimento para quem contribui com o crescimento' },
  ];

  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
<title>${esc(q.label)}</title>
<style>
  @page { size: A4 portrait; margin: 0; }
  * { box-sizing: border-box; margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { font-family: 'Segoe UI', Arial, Helvetica, sans-serif; }

  .sheet {
    width: 210mm; height: 297mm; position: relative; overflow: hidden;
    background: #0d2f6b; color: #fff; display: flex; flex-direction: column;
  }
  /* ondas decorativas */
  .wave { position: absolute; border-radius: 50%; pointer-events: none; }
  .w1 { width: 340mm; height: 200mm; background: #10429b; top: -95mm; left: -70mm; }
  .w2 { width: 260mm; height: 150mm; background: rgba(255,255,255,.06); top: 118mm; left: -60mm; }

  /* topo */
  .top { position: relative; padding: 9mm 14mm 0; text-align: center; }
  .brand { font-size: 17pt; font-weight: 800; letter-spacing: 3px; }
  .brand small { display: block; font-size: 8pt; letter-spacing: 5px; opacity: .8; font-weight: 600; margin-top: 1mm; }
  .brand img { max-height: 15mm; max-width: 55mm; }

  .title { margin-top: 5mm; line-height: .82; }
  .title .l1 { font-size: 50pt; font-weight: 900; letter-spacing: -2px; }
  .title .l2 { font-size: 34pt; font-weight: 900; letter-spacing: -1px; }
  .title .l2 em { font-style: normal; font-size: 17pt; opacity: .85; margin-right: 3mm; }

  .tagline {
    margin-top: 4mm; font-size: 7pt; font-weight: 700;
    letter-spacing: 1.6px; opacity: .9; text-transform: uppercase;
  }

  /* balão de chamada */
  .bubble {
    position: relative; display: inline-block; margin-top: 5mm;
    background: #fff; color: #0d2f6b; border-radius: 8mm;
    padding: 4mm 10mm; font-size: 18pt; font-weight: 900; line-height: 1.05;
  }
  .bubble::after {
    content: ''; position: absolute; bottom: -4mm; left: 14mm;
    border-width: 4mm 4mm 0 0; border-style: solid; border-color: #fff transparent transparent transparent;
  }

  /* corpo branco */
  .body {
    position: relative; background: #fff; color: #0d2f6b;
    margin-top: 7mm; flex: 1; border-radius: 12mm 12mm 0 0;
    padding: 7mm 12mm 0; text-align: center;
  }
  .intro { font-size: 9.5pt; line-height: 1.45; max-width: 150mm; margin: 0 auto; }
  .intro b { color: #0b5fd4; }

  .sec-label {
    margin: 5.5mm 0 4mm; font-size: 9pt; font-weight: 900;
    letter-spacing: 1.2px; color: #0b5fd4;
  }
  .benefits { display: flex; gap: 5mm; justify-content: center; }
  .ben { flex: 1; }
  .ben .ic {
    width: 11.5mm; height: 11.5mm; margin: 0 auto 2mm; border-radius: 50%;
    background: #e8f0fc; display: flex; align-items: center; justify-content: center; font-size: 13pt;
  }
  .ben .tx { font-size: 7pt; line-height: 1.35; color: #2a4a7a; }

  /* bloco do QR */
  .qrbox {
    margin: 5.5mm auto 0; background: #0d2f6b; color: #fff;
    border-radius: 7mm; padding: 5mm 5mm 4.5mm; width: 100mm;
  }
  .qrbox .cta { font-size: 11pt; font-weight: 900; letter-spacing: .8px; margin-bottom: 3.5mm; }
  .qrframe { background: #fff; border-radius: 5mm; padding: 3mm; display: inline-block; line-height: 0; }
  .qrframe svg { width: 55mm; height: 55mm; display: block; }
  .qrhint { margin-top: 3mm; font-size: 7.5pt; opacity: .85; }
  .qrloc { margin-top: 2mm; font-size: 10.5pt; font-weight: 800; }

  /* rodapé */
  .closing {
    margin-top: 5mm; font-size: 15pt; font-weight: 900;
    line-height: 1.12; color: #0d2f6b;
  }
  .closing span { color: #0b5fd4; }
  .pills {
    margin-top: 4mm; padding: 3mm 0 4mm; border-top: .6mm solid #dce7f7;
    display: flex; justify-content: center; gap: 8mm;
    font-size: 7pt; font-weight: 800; letter-spacing: 1px; color: #7f9dc4;
  }
</style></head><body>
<div class="sheet">
  <div class="wave w1"></div>
  <div class="wave w2"></div>

  <div class="top">
    <div class="brand">
      ${logo ? `<img src="${esc(logo)}" alt="">` : `LACTALIS<small>BRASIL</small>`}
    </div>

    <div class="title">
      <div class="l1">VOZ</div>
      <div class="l2"><em>DA</em>OPERAÇÃO</div>
    </div>

    <div class="tagline">A sua voz transforma &nbsp;·&nbsp; A nossa operação evolui</div>

    <div class="bubble">${p.call}</div>
  </div>

  <div class="body">
    <div class="intro"> O <b>Voz da Operação</b> é o canal que conecta você às mudanças
      que fazem a diferença todos os dias.
    </div>

    <div class="sec-label">QUANDO VOCÊ FALA, A GENTE AVANÇA</div>
    <div class="benefits">
      ${BENEFITS.map(b => `<div class="ben"><div class="ic">${b.i}</div><div class="tx">${b.t}</div></div>`).join('')}
    </div>

    <div class="qrbox">
      <div class="cta">${p.cta}</div>
      <div class="qrframe">${svg}</div>
      <div class="qrhint">Aponte a câmera do seu celular para o código</div>
      <div class="qrloc">${esc(q.cd)}${q.sector ? ' · ' + esc(q.sector) : ''}</div>
    </div>

    <div class="closing">SUA VOZ, <span>NOSSA FORÇA</span>,<br>GRANDES RESULTADOS!</div>

    <div class="pills">
      <span>SEGURANÇA</span><span>COLABORAÇÃO</span><span>AGILIDADE</span><span>RESULTADOS</span>
    </div>
  </div>
</div>
<script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script>
</body></html>`);
  w.document.close();
}

/* ══════════ CARTAZ PERSONALIZADO ══════════ */
/* A arte é reduzida no navegador antes de virar base64, para não
   pesar no banco. A posição do QR é guardada em porcentagem, então
   funciona igual em qualquer resolução de impressão. */

const FLYER_MAX_W = 1600;   // px — largura máxima salva
const FLYER_DEF   = { x: 50, y: 72, size: 22, box: true };

function flyerCfg() {
  const c = M.settings.flyer_config;
  const obj = (typeof c === 'string') ? (JSON.parse(c || '{}')) : (c || {});
  return Object.assign({}, FLYER_DEF, obj);
}

function onFlyerUpload(ev) {
  const file = ev.target.files[0];
  ev.target.value = '';
  if (!file) return;
  if (!/^image\//.test(file.type)) { toast('Envie um arquivo de imagem (JPG ou PNG).', 'orange'); return; }

  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = async () => {
      const scale = Math.min(1, FLYER_MAX_W / img.naturalWidth);
      const cv = document.createElement('canvas');
      cv.width  = Math.round(img.naturalWidth  * scale);
      cv.height = Math.round(img.naturalHeight * scale);
      const ctx = cv.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.drawImage(img, 0, 0, cv.width, cv.height);

      // JPEG comprime bem fotos; PNG preserva arte chapada com transparência
      const isPng = /png/i.test(file.type);
      const data = isPng ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.85);

      const kb = Math.round(data.length * 0.75 / 1024);
      if (kb > 3000) { toast('Arte muito pesada (' + kb + ' KB). Reduza a resolução e tente de novo.', 'orange'); return; }

      M.settings.flyer_image = data;
      if (!M.settings.flyer_config || !Object.keys(flyerCfg()).length) M.settings.flyer_config = FLYER_DEF;
      try {
        await DB.update('app_settings', 'app', { flyer_image: data });
      } catch (e) {
        toast('Rode o 08-flyer.sql no Supabase para salvar a arte.', 'orange');
      }
      renderFlyerEditor();
      renderQrList();
      toast('Arte enviada (' + kb + ' KB). Agora posicione o QR.', 'green');
    };
    img.onerror = () => toast('Não foi possível ler a imagem.', 'red');
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function removeFlyer() {
  confirmAction('Remover arte', 'O cartaz personalizado será apagado e os QR Codes voltam a usar o cartaz padrão do sistema.', async () => {
    M.settings.flyer_image = '';
    try { await DB.update('app_settings', 'app', { flyer_image: '' }); } catch (e) {}
    renderFlyerEditor(); renderQrList();
    toast('Arte removida.', 'orange');
  });
}

function renderFlyerEditor() {
  const has = !!(M.settings.flyer_image);
  $('flyer-empty').classList.toggle('hidden', has);
  $('flyer-editor').classList.toggle('hidden', !has);
  $('flyer-remove').classList.toggle('hidden', !has);
  if (!has) return;

  const cfg = flyerCfg();
  $('flyer-img').src = M.settings.flyer_image;
  $('flyer-size').value = cfg.size;
  $('flyer-size-val').textContent = cfg.size;
  $('flyer-box').checked = cfg.box !== false;

  const list = M.qr_codes.filter(q => scopeCds().includes(q.cd));
  fillSelect('flyer-preview-qr', list.length
    ? list.map(q => ({ value: q.id, label: q.label + ' — ' + q.cd }))
    : [{ value: '', label: 'Crie um QR Code primeiro' }]);

  updateFlyerQr();
  enableFlyerDrag();
}

function updateFlyerQr() {
  const cfg = flyerCfg();
  const size = +$('flyer-size').value;
  const box  = $('flyer-box').checked;
  $('flyer-size-val').textContent = size;

  const el = $('flyer-qr');
  el.style.width = size + '%';
  el.style.left  = cfg.x + '%';
  el.style.top   = cfg.y + '%';
  el.style.transform = 'translate(-50%, -50%)';
  el.classList.toggle('boxed', box);

  const qid = $('flyer-preview-qr').value;
  const q = byId(M.qr_codes, qid);
  const url = q ? qrUrlFor(q) : (baseUrl() || 'https://exemplo.com');
  try {
    el.innerHTML = QRCode.toSVG(url, { size: 400, dark: '#0a2a6b' });
  } catch (e) { el.innerHTML = ''; }

  // mantém proporção quadrada
  requestAnimationFrame(() => { el.style.height = el.offsetWidth + 'px'; });
}

function enableFlyerDrag() {
  const stage = $('flyer-stage'), el = $('flyer-qr');
  if (el._dragReady) return;
  el._dragReady = true;

  const move = (clientX, clientY) => {
    const r = stage.getBoundingClientRect();
    let x = ((clientX - r.left) / r.width) * 100;
    let y = ((clientY - r.top) / r.height) * 100;
    x = Math.max(6, Math.min(94, x));
    y = Math.max(6, Math.min(94, y));
    el.style.left = x + '%';
    el.style.top  = y + '%';
    const cfg = flyerCfg();
    M.settings.flyer_config = { x: +x.toFixed(1), y: +y.toFixed(1), size: cfg.size, box: cfg.box };
  };

  const start = e => {
    e.preventDefault();
    el.classList.add('dragging');
    const onMove = ev => {
      const t = ev.touches ? ev.touches[0] : ev;
      move(t.clientX, t.clientY);
    };
    const onUp = () => {
      el.classList.remove('dragging');
      document.removeEventListener('mousemove', onMove);
      document.removeEventListener('mouseup', onUp);
      document.removeEventListener('touchmove', onMove);
      document.removeEventListener('touchend', onUp);
    };
    document.addEventListener('mousemove', onMove);
    document.addEventListener('mouseup', onUp);
    document.addEventListener('touchmove', onMove, { passive: false });
    document.addEventListener('touchend', onUp);
  };
  el.addEventListener('mousedown', start);
  el.addEventListener('touchstart', start, { passive: false });
}

async function saveFlyer() {
  const cur = flyerCfg();
  const cfg = {
    x: cur.x, y: cur.y,
    size: +$('flyer-size').value,
    box: $('flyer-box').checked,
  };
  M.settings.flyer_config = cfg;
  try {
    await DB.update('app_settings', 'app', { flyer_config: cfg });
    toast('Posição salva! Todos os cartazes usam esta configuração.', 'green');
  } catch (e) {
    toast('Rode o 08-flyer.sql no Supabase para salvar.', 'orange');
  }
  renderQrList();
}

/* ---- Composição final: arte + QR ---- */
function composeFlyer(qrId) {
  return new Promise((resolve, reject) => {
    const q = byId(M.qr_codes, qrId);
    if (!q || !M.settings.flyer_image) return reject(new Error('Sem arte definida.'));
    const cfg = flyerCfg();

    const art = new Image();
    art.onload = () => {
      const cv = document.createElement('canvas');
      cv.width = art.naturalWidth; cv.height = art.naturalHeight;
      const ctx = cv.getContext('2d');
      ctx.drawImage(art, 0, 0);

      const qrPx = Math.round(cv.width * (cfg.size / 100));
      const cx   = cv.width  * (cfg.x / 100);
      const cy   = cv.height * (cfg.y / 100);
      const pad  = cfg.box !== false ? Math.round(qrPx * 0.055) : 0;
      const boxPx = qrPx + pad * 2;
      const bx = Math.round(cx - boxPx / 2);
      const by = Math.round(cy - boxPx / 2);

      if (cfg.box !== false) {
        const r = Math.round(boxPx * 0.06);
        ctx.save();
        ctx.shadowColor = 'rgba(0,0,0,.28)';
        ctx.shadowBlur = Math.round(boxPx * 0.05);
        ctx.shadowOffsetY = Math.round(boxPx * 0.015);
        ctx.fillStyle = '#fff';
        ctx.beginPath();
        if (ctx.roundRect) ctx.roundRect(bx, by, boxPx, boxPx, r);
        else ctx.rect(bx, by, boxPx, boxPx);
        ctx.fill();
        ctx.restore();
      }

      const qrCv = QRCode.toCanvas(qrUrlFor(q), { size: qrPx * 2, margin: 1, dark: '#0a2a6b' });
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(qrCv, bx + pad, by + pad, qrPx, qrPx);

      resolve(cv);
    };
    art.onerror = () => reject(new Error('Não foi possível carregar a arte.'));
    art.src = M.settings.flyer_image;
  });
}

async function downloadFlyer(qrId) {
  try {
    const cv = await composeFlyer(qrId);
    const q = byId(M.qr_codes, qrId);
    const a = document.createElement('a');
    a.href = cv.toDataURL('image/png');
    a.download = 'cartaz-' + q.label.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.png';
    a.click();
    toast('Cartaz baixado!', 'green');
  } catch (e) { toast(e.message, 'red'); }
}

async function printFlyer(qrId) {
  try {
    const cv = await composeFlyer(qrId);
    const q = byId(M.qr_codes, qrId);
    const img = cv.toDataURL('image/png');
    const vertical = cv.height >= cv.width;
    const w = window.open('', '_blank');
    w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
      <title>${esc(q.label)}</title><style>
      @page { size: A4 ${vertical ? 'portrait' : 'landscape'}; margin: 0; }
      *{margin:0;padding:0;box-sizing:border-box}
      html,body{width:100%;height:100%}
      body{display:flex;align-items:center;justify-content:center;background:#fff}
      img{max-width:100%;max-height:100%;display:block}
      </style></head><body><img src="${img}">
      <script>window.onload=()=>setTimeout(()=>window.print(),600)<\/script>
      </body></html>`);
    w.document.close();
  } catch (e) { toast(e.message, 'red'); }
}

/* ══════════ CONFIGURAÇÕES ══════════ */
function renderConfig() {
  renderCfgUsers(); renderCfgEmployees(); renderCfgEmails();
  renderCfgLogThemes(); renderCfgSurvThemes(); renderVersionHistory();
}

/* -- gestores -- */
function renderCfgUsers() {
  // respeita o filtro de CD do cabeçalho
  const cds = dashCds();
  const vendoTudo = S.dashCd === REGIONAL || S.dashCd === 'TODOS';
  const lista = M.profiles.filter(u =>
    vendoTudo || u.cd === S.dashCd || u.cd === REGIONAL || u.cd === 'TODOS');
  $('cfg-users-list').innerHTML = lista.map(u => `
    <div class="list-item">
      <div class="list-avatar ${u.role}">${esc(initials(u.name))}</div>
      <div class="list-body">
        <div class="list-name">${esc(u.name)}
          <span class="badge ${u.role === 'admin' ? 'badge-gray' : u.role === 'gerente' ? 'badge-purple' : u.role === 'coordenador' ? 'badge-blue' : 'badge-green'}">${ROLE_LABEL[u.role]}</span></div>
        <div class="list-meta">${ico('chave',12)} ${esc(u.email || 'sem e-mail de login')} · Matrícula ${esc(u.matricula)} · ${esc(u.cd)}</div>
      </div>
      <button class="btn-icon" title="Editar" onclick="openUserModal('${u.id}')">${ico('lapis', 14)}</button>
      ${u.id !== 'u0' ? `<button class="btn-icon del" title="Remover" onclick="removeUser('${u.id}')">${ico('lixeira', 14)}</button>` : ''}
    </div>`).join('') || noData('Nenhum gestor neste CD.');
}
function updateRoleHint() {
  const box = $('usr-role-hint');
  if (!box) return;
  const r = $('usr-role').value;
  box.querySelector('div').innerHTML = ROLE_HELP[r] || '';
}

function openUserModal(id) {
  S._editUser = id || null;
  const u = id ? byId(M.profiles, id) : null;
  $('modal-user-title').innerHTML = (u ? ico('usuario',17) + ' Editar Gestor' : ico('usuario',17) + ' Novo Gestor') +
    ` <button class="modal-close" onclick="closeModal('modal-user')">${ico('fechar', 15)}</button>`;
  fillSelect('usr-cd', [{ value: REGIONAL, label: 'Regional — todos os CDs' }, ...CDS.map(c => ({ value: c, label: c }))], u ? u.cd : CDS[0]);
  $('usr-name').value = u ? u.name : '';
  $('usr-matricula').value = u ? u.matricula : '';
  $('usr-pass').value = u ? (DB.online ? '' : (u.password || '')) : '';
  $('usr-pass').placeholder = u && DB.online ? 'deixe em branco para manter' : 'Senha de acesso';
  $('usr-role').value = u ? u.role : 'supervisor';
  $('usr-email').value = u ? (u.email || '') : '';
  updateRoleHint();
  openModal('modal-user');
}
async function submitUser() {
  const name = $('usr-name').value.trim(), mat = $('usr-matricula').value.trim(), pass = $('usr-pass').value.trim();
  const role = $('usr-role').value, cd = $('usr-cd').value, email = $('usr-email').value.trim();
  const mail = DB.normalizeEmail(email);
  if (!name || !mat) { toast('Nome e matrícula são obrigatórios.', 'orange'); return; }
  if (!mail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(mail)) {
    toast('Informe um e-mail válido — é com ele que a pessoa faz login.', 'orange'); return;
  }
  if (!S._editUser && !pass) { toast('Defina uma senha para o novo gestor.', 'orange'); return; }
  if (M.profiles.some(u => u.matricula === mat && u.id !== S._editUser)) { toast('Já existe gestor com esta matrícula.', 'orange'); return; }
  if (M.profiles.some(u => String(u.email || '').toLowerCase() === mail && u.id !== S._editUser)) {
    toast('Este e-mail já está em uso por outro gestor.', 'orange'); return;
  }
  try {
    if (S._editUser) {
      const orig = byId(M.profiles, S._editUser);
      const emailMudou = orig && String(orig.email || '').toLowerCase() !== mail;
      const patch = { name, matricula: mat, role, cd, email: mail };

      if (DB.online) {
        // O login é o e-mail: trocá-lo exige atualizar também o Auth.
        if (emailMudou) {
          await DB.rpc('set_staff_email', { p_profile: S._editUser, p_email: mail });
        }
        if (pass) {
          await DB.rpc('set_staff_password', { p_profile: S._editUser, p_password: pass });
        }
        // matrícula, nome, nível e CD são campos comuns do perfil
        await DB.update('profiles', S._editUser, { name, matricula: mat, role, cd });
      } else {
        if (pass) patch.password = pass;
        await DB.update('profiles', S._editUser, patch);
      }

      Object.assign(orig, patch);
      if (S.user && S.user.id === S._editUser) Object.assign(S.user, patch);
      toast('Gestor atualizado!' + (emailMudou ? ' O novo login é ' + mail + '.' : ''), 'green');
    } else {
      if (DB.online) {
        await DB.rpc('create_staff', {
          p_matricula: mat, p_name: name, p_password: pass,
          p_role: role, p_cd: cd, p_email: mail,
        });
        M.profiles = await DB.select('profiles');
      } else {
        const rec = await DB.insert('profiles', { name, matricula: mat, password: pass, role, cd, email: mail, active: true });
        M.profiles.push(rec);
      }
      toast('Gestor cadastrado!', 'green');
    }
  } catch (e) { toast(e.message, 'red'); return; }
  closeModal('modal-user'); renderCfgUsers(); renderCfgLogThemes();
}
function removeUser(id) {
  if (id === 'u0') { toast('O administrador principal não pode ser removido.', 'orange'); return; }
  if (S.user && S.user.id === id) { toast('Você não pode remover o próprio usuário.', 'orange'); return; }
  const u = byId(M.profiles, id);
  confirmAction('Remover gestor', `Remover ${u.name}? Os temas sob responsabilidade dele ficarão sem supervisor.`, async () => {
    try {
      if (DB.online) await DB.rpc('delete_staff', { p_profile: id });
      else await DB.remove('profiles', id);
    } catch (e) { toast(e.message, 'red'); return; }
    M.profiles = M.profiles.filter(x => x.id !== id);
    for (const t of M.log_themes.filter(t => t.supervisor_id === id)) {
      await DB.update('log_themes', t.id, { supervisor_id: null });
      t.supervisor_id = null;
    }
    renderCfgUsers(); renderCfgLogThemes();
    toast('Gestor removido.', 'orange');
  });
}

/* -- colaboradores -- */
function renderCfgEmployees() {
  const q = ($('emp-search').value || '').toLowerCase().trim();
  let list = M.employees.filter(e => dashCds().includes(e.cd) || e.cd === REGIONAL);
  if (q) list = list.filter(e => e.matricula.toLowerCase().includes(q) || e.name.toLowerCase().includes(q));
  list.sort((a, b) => a.cd.localeCompare(b.cd) || a.name.localeCompare(b.name));
  const total = M.employees.filter(e => dashCds().includes(e.cd) || e.cd === REGIONAL).length;
  $('cfg-emp-list').innerHTML = list.length
    ? `<div class="text-muted mb-1">${list.length} de ${total} colaborador${total !== 1 ? 'es' : ''}</div>
       <div class="scroll-list">${list.map(e => `
        <div class="list-item">
          <div class="list-avatar emp">${esc(initials(e.name))}</div>
          <div class="list-body"><div class="list-name">${esc(e.name)}
            <span class="cd-tag">${esc(e.cd.replace('CD ', ''))}</span></div>
            <div class="list-meta">Matrícula ${esc(e.matricula)} · ${esc(e.job_title || 'sem função')} · ${esc(e.shift)} · ${esc(e.sector)}${e.admission_date ? ' · desde ' + fmtDateISO(e.admission_date) : ''}</div></div>
          <button class="btn-icon" title="Editar" onclick="openEmpModal('${e.id}')">${ico('lapis', 14)}</button>
          <button class="btn-icon del" title="Remover" onclick="removeEmp('${e.id}')">${ico('lixeira', 14)}</button>
        </div>`).join('')}</div>`
    : emptyBox('usuarios', 'Nenhum colaborador encontrado', 'Cadastre ou importe a lista de colaboradores ativos.');
}
function openEmpModal(id) {
  S._editEmp = id || null;
  const e = id ? byId(M.employees, id) : null;
  $('modal-emp-title').innerHTML = (e ? ico('usuario',17) + ' Editar Colaborador' : ico('usuario',17) + ' Novo Colaborador') +
    ` <button class="modal-close" onclick="closeModal('modal-emp')">${ico('fechar', 15)}</button>`;
  const cdsEmp = [{ value: REGIONAL, label: 'Regional — atua em todos os CDs' },
                  ...scopeCds().map(c => ({ value: c, label: c }))];
  fillSelect('emp-cd', cdsEmp, e ? e.cd : currentCd());
  $('emp-matricula').value = e ? e.matricula : '';
  $('emp-name').value = e ? e.name : '';
  $('emp-shift').value = e ? e.shift : SHIFTS[0];
  $('emp-sector').value = e ? e.sector : '';
  $('emp-job').value = e ? (e.job_title || '') : '';
  $('emp-admission').value = e ? (e.admission_date || '') : '';
  openModal('modal-emp');
}
async function submitEmp() {
  const mat = $('emp-matricula').value.trim(), name = $('emp-name').value.trim();
  const cd = $('emp-cd').value, shift = $('emp-shift').value, sector = $('emp-sector').value.trim();
  const job = $('emp-job').value.trim(), adm = $('emp-admission').value;
  if (!mat || !name) { toast('Matrícula e nome são obrigatórios.', 'orange'); return; }
  if (M.employees.some(e => e.matricula === mat && e.id !== S._editEmp)) { toast('Já existe colaborador com esta matrícula.', 'orange'); return; }
  if (S._editEmp) {
    const patch = { matricula: mat, name, cd, shift, sector, job_title: job, admission_date: adm };
    await DB.update('employees', S._editEmp, patch);
    Object.assign(byId(M.employees, S._editEmp), patch);
    toast('Colaborador atualizado!', 'green');
  } else {
    const rec = await DB.insert('employees', { matricula: mat, name, cd, shift, sector, job_title: job, admission_date: adm, active: true });
    M.employees.push(rec);
    toast('Colaborador cadastrado!', 'green');
  }
  closeModal('modal-emp'); renderCfgEmployees();
}
function removeEmp(id) {
  const e = byId(M.employees, id);
  confirmAction('Remover colaborador', `Remover ${e.name}? Ele deixará de poder votar e registrar pontos.`, async () => {
    await DB.remove('employees', id);
    M.employees = M.employees.filter(x => x.id !== id);
    renderCfgEmployees();
    toast('Colaborador removido.', 'orange');
  });
}
function openImportModal() {
  fillSelect('import-cd', [{ value: REGIONAL, label: 'Regional — atua em todos os CDs' },
                           ...scopeCds().map(c => ({ value: c, label: c }))], currentCd());
  $('import-text').value = '';
  $('import-preview').classList.add('hidden');
  $('import-btn').disabled = true;
  S._importRows = [];
  openModal('modal-import');
}

/* Normaliza data: aceita 10/05/2021, 10-05-2021, 2021-05-10 e serial do Excel */
function parseAdmission(v) {
  const t = String(v || '').trim();
  if (!t) return '';
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  m = t.match(/^(\d{1,2})[\/\-.](\d{1,2})[\/\-.](\d{2,4})$/);
  if (m) {
    let [, d, mo, y] = m;
    if (y.length === 2) y = (+y > 50 ? '19' : '20') + y;
    return `${y}-${mo.padStart(2, '0')}-${d.padStart(2, '0')}`;
  }
  // serial do Excel (dias desde 30/12/1899)
  if (/^\d{5}$/.test(t)) {
    const dt = new Date(Date.UTC(1899, 11, 30) + (+t) * 86400000);
    return dt.toISOString().slice(0, 10);
  }
  return '';
}

/* Normaliza turno: 1, 1º, 1o, "primeiro", "turno 1" → "1º Turno" */
function parseShift(v) {
  const t = String(v || '').trim().toLowerCase();
  if (!t) return SHIFTS[0];
  if (/1|prim/.test(t)) return '1º Turno';
  if (/2|seg/.test(t))  return '2º Turno';
  if (/3|ter/.test(t))  return '3º Turno';
  return SHIFTS[0];
}

function splitLine(line) {
  // Excel copiado usa TAB; texto digitado costuma usar ; ou ,
  if (line.includes('\t')) return line.split('\t');
  if (line.includes(';'))  return line.split(';');
  if (line.includes(','))  return line.split(',');
  return [line];
}

function analyzeImport() {
  const raw = $('import-text').value;
  const cd  = $('import-cd').value;
  const box = $('import-preview'), btn = $('import-btn');

  const lines = raw.split(/\r?\n/).map(l => l.trim()).filter(Boolean);
  if (!lines.length) { box.classList.add('hidden'); btn.disabled = true; S._importRows = []; return; }

  const rows = [];
  const seen = new Set();

  lines.forEach((line, idx) => {
    const p = splitLine(line).map(x => x.trim().replace(/^["']|["']$/g, ''));
    const mat = (p[0] || '').replace(/\s+/g, '');
    const nome = p[1] || '';

    // cabeçalho: primeira linha sem matrícula numérica e com palavra conhecida
    if (idx === 0 && /matr|nome|colaborador/i.test(line) && !/^\d/.test(mat)) return;

    let status = 'ok', motivo = '';
    if (!mat || !nome) { status = 'err'; motivo = 'faltou matrícula ou nome'; }
    else if (seen.has(mat)) { status = 'err'; motivo = 'repetida na lista'; }
    else if (M.employees.some(e => e.matricula === mat)) { status = 'dup'; motivo = 'já cadastrada'; }

    if (mat) seen.add(mat);
    rows.push({
      matricula: mat, name: nome,
      shift: parseShift(p[2]), sector: (p[3] || '').trim(),
      job_title: (p[4] || '').trim(), admission_date: parseAdmission(p[5]),
      cd, status, motivo,
    });
  });

  S._importRows = rows;
  const nOk  = rows.filter(r => r.status === 'ok').length;
  const nDup = rows.filter(r => r.status === 'dup').length;
  const nErr = rows.filter(r => r.status === 'err').length;

  $('import-stats').innerHTML =
    `<span class="import-stat ok"> ${nOk} para importar</span>` +
    (nDup ? `<span class="import-stat dup">↺ ${nDup} já cadastrada${nDup > 1 ? 's' : ''}</span>` : '') +
    (nErr ? `<span class="import-stat err"> ${nErr} com problema</span>` : '');

  $('import-tbody').innerHTML = rows.slice(0, 200).map(r => `
    <tr class="${r.status}">
      <td><strong>${esc(r.matricula || '—')}</strong></td>
      <td>${esc(r.name || '—')}</td>
      <td style="font-size:12px">${esc(r.shift)}</td>
      <td style="font-size:12px">${esc(r.sector || '—')}</td>
      <td style="font-size:12px">${esc(r.job_title || '—')}</td>
      <td style="font-size:12px;white-space:nowrap">${r.admission_date ? fmtDateISO(r.admission_date) : '—'}</td>
      <td><span class="row-tag ${r.status}">${r.status === 'ok' ? 'novo' : r.status === 'dup' ? 'existe' : esc(r.motivo)}</span></td>
    </tr>`).join('') +
    (rows.length > 200 ? `<tr><td colspan="7" class="text-muted" style="text-align:center">…e mais ${rows.length - 200} linha(s)</td></tr>` : '');

  box.classList.remove('hidden');
  btn.disabled = nOk === 0;
  btn.textContent = nOk ? ` Importar ${nOk} colaborador${nOk > 1 ? 'es' : ''}` : ' Importar';
}

async function submitImport() {
  const rows = (S._importRows || []).filter(r => r.status === 'ok');
  if (!rows.length) { toast('Nenhuma linha válida para importar.', 'orange'); return; }
  const btn = $('import-btn');
  btn.disabled = true; btn.textContent = 'Importando...';

  let ok = 0, falhou = 0;
  for (const r of rows) {
    try {
      const rec = await DB.insert('employees', {
        matricula: r.matricula, name: r.name, cd: r.cd,
        shift: r.shift, sector: r.sector || '—',
        job_title: r.job_title, admission_date: r.admission_date || null,
        active: true,
      });
      M.employees.push(rec); ok++;
    } catch (e) { falhou++; }
  }

  closeModal('modal-import');
  renderCfgEmployees();
  toast(`${ok} colaborador${ok > 1 ? 'es' : ''} importado${ok > 1 ? 's' : ''}` +
        (falhou ? ` · ${falhou} falhou(ram)` : ''), ok ? 'green' : 'red');
}

/* -- e-mails -- */
function renderCfgEmails() {
  const list = M.notify_emails.filter(e => dashCds().includes(e.cd) || e.cd === REGIONAL || e.cd === 'TODOS');
  $('cfg-emails-list').innerHTML = list.length ? list.map(e => `
    <div class="email-row">
      <div class="email-info"><div class="email-addr">${esc(e.address)}</div>
        <div class="email-name">${esc(e.name)} · ${esc(e.cd)}</div></div>
      <div class="email-events">
        <span class="evt-chip new ${e.on_new ? 'on' : ''}"      onclick="toggleEvt('${e.id}','on_new')">Novo</span>
        <span class="evt-chip warn ${e.on_warning ? 'on' : ''}" onclick="toggleEvt('${e.id}','on_warning')">12h</span>
        <span class="evt-chip exp ${e.on_expired ? 'on' : ''}"  onclick="toggleEvt('${e.id}','on_expired')">Vencido</span>
        <span class="evt-chip upd ${e.on_update !== false ? 'on' : ''}" onclick="toggleEvt('${e.id}','on_update')">Devolutiva</span>
        <span class="evt-chip done ${e.on_done !== false ? 'on' : ''}"  onclick="toggleEvt('${e.id}','on_done')">Concluído</span>
      </div>
      <button class="btn-icon del" title="Remover" onclick="removeEmail('${e.id}')">${ico('lixeira', 14)}</button>
    </div>`).join('') : noData('Nenhum destinatário cadastrado.');
}
function openEmailModal() {
  fillSelect('eml-cd', [{ value: REGIONAL, label: 'Regional — todos os CDs' }, ...scopeCds().map(c => ({ value: c, label: c }))]);
  $('eml-name').value = ''; $('eml-addr').value = '';
  ['eml-new', 'eml-warn', 'eml-exp', 'eml-upd', 'eml-done'].forEach(i => $(i).checked = true);
  openModal('modal-email');
}
async function submitEmail() {
  const name = $('eml-name').value.trim(), addr = $('eml-addr').value.trim();
  if (!name || !addr) { toast('Preencha nome e e-mail.', 'orange'); return; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(addr)) { toast('E-mail inválido.', 'orange'); return; }
  const rec = await DB.insert('notify_emails', {
    name, address: addr, cd: $('eml-cd').value,
    on_new: $('eml-new').checked, on_warning: $('eml-warn').checked, on_expired: $('eml-exp').checked,
    on_update: $('eml-upd').checked, on_done: $('eml-done').checked,
  });
  M.notify_emails.push(rec);
  closeModal('modal-email'); renderCfgEmails();
  toast('Destinatário adicionado!', 'green');
}
async function toggleEvt(id, field) {
  const e = byId(M.notify_emails, id); if (!e) return;
  e[field] = !e[field];
  await DB.update('notify_emails', id, { [field]: e[field] });
  renderCfgEmails();
}
async function removeEmail(id) {
  await DB.remove('notify_emails', id);
  M.notify_emails = M.notify_emails.filter(e => e.id !== id);
  renderCfgEmails();
}

/* -- temas logística -- */
function renderCfgLogThemes() {
  if (!S.draftLogThemes) S.draftLogThemes = JSON.parse(JSON.stringify(M.log_themes));
  // o ponto cai sempre no coordenador, que depois designa quem executa
  const sups = M.profiles.filter(u => ['coordenador', 'admin'].includes(u.role) && u.active !== false);
  const cds  = scopeCds();
  const visiveis = dashCds();
  $('cfg-log-themes').innerHTML = S.draftLogThemes
    .map((t, i) => ({ t, i }))
    .filter(x => visiveis.includes(x.t.cd))
    .map(({ t, i }) => {
    const c = CRIT[t.criticality] || CRIT.media;
    return `
    <div class="theme-editor-item"><div class="theme-editor-header">
      <div class="ico-pick">
        <button class="ico-pick-btn" onclick="toggleIcoPick(${i})" title="Trocar ícone">${temaIco(t.icon, 17)}</button>
        <div class="ico-pick-menu" id="icopick-${i}">
          ${ICO_TEMA.map(([n, lbl]) => `<button class="ico-opt ${t.icon === n ? 'sel' : ''}" title="${lbl}"
            onclick="setTemaIco(${i},'${n}')">${ico(n, 17)}</button>`).join('')}
        </div>
      </div>
      <input class="theme-editor-name-input" value="${esc(t.label)}" oninput="S.draftLogThemes[${i}].label=this.value">
      <select class="sup-select cd-select" onchange="S.draftLogThemes[${i}].cd=this.value;renderCfgLogThemes()">
        ${cds.map(cd => `<option value="${esc(cd)}" ${t.cd === cd ? 'selected' : ''}>${esc(cd.replace('CD ', ''))}</option>`).join('')}
      </select>
      <select class="sup-select sla-select t-${slaInfo(temaSla(t)).tone}" onchange="S.draftLogThemes[${i}].sla_hours=+this.value;renderCfgLogThemes()">
        ${SLA_OPCOES.map(hh => `<option value="${hh}" ${temaSla(t) === hh ? 'selected' : ''}>${hh}h · ${SLA[hh].label}</option>`).join('')}
      </select>
      <select class="sup-select" onchange="S.draftLogThemes[${i}].supervisor_id=this.value||null">
        <option value="">— sem coordenador —</option>
        ${sups.map(u => `<option value="${u.id}" ${t.supervisor_id === u.id ? 'selected' : ''}>${esc(u.name)}</option>`).join('')}
      </select>
      <button class="btn-icon del" title="Remover tema" onclick="removeLogTheme(${i})">${ico('lixeira', 14)}</button>
    </div></div>`;
  }).join('') || noData('Nenhum tema cadastrado para este CD.');
}
function toggleIcoPick(i) {
  const m = $('icopick-' + i);
  const aberto = m.classList.contains('open');
  document.querySelectorAll('.ico-pick-menu').forEach(x => x.classList.remove('open'));
  if (!aberto) m.classList.add('open');
}
function setTemaIco(i, nome) {
  S.draftLogThemes[i].icon = nome;
  renderCfgLogThemes();
}

function addLogTheme() {
  if (!S.draftLogThemes) S.draftLogThemes = JSON.parse(JSON.stringify(M.log_themes));
  const sup = M.profiles.find(u => u.role === 'coordenador') || M.profiles.find(u => u.role === 'admin');
  S.draftLogThemes.push({ id: 'new_' + Date.now(), label: 'Novo Tema', icon: '', cd: currentCd(),
    criticality: 'media', sla_hours: 72, supervisor_id: sup ? sup.id : null, active: true });
  renderCfgLogThemes();
  toast('Tema adicionado. Clique em Salvar para confirmar.', 'blue');
}
function removeLogTheme(i) {
  S.draftLogThemes.splice(i, 1);
  renderCfgLogThemes();
}
/* Colunas que existem de fato na tabela log_themes.
   Online os temas chegam pela view v_log_themes, que traz também
   supervisor_name e supervisor_email — mandar esses de volta faz
   o banco recusar a gravação inteira. */
const COLUNAS_TEMA = ['id', 'label', 'icon', 'cd', 'criticality',
                      'sla_hours', 'supervisor_id', 'active'];

function temaParaBanco(t) {
  const row = {};
  COLUNAS_TEMA.forEach(c => { if (t[c] !== undefined) row[c] = t[c]; });
  // tema novo mantém o prefixo: é assim que a camada de dados
  // sabe que é INSERT e deixa o banco gerar o id
  if (!t.id || String(t.id).startsWith('new_')) row.id = 'new_';
  row.active = t.active !== false;
  return row;
}

async function saveLogThemes() {
  const btn = document.querySelector('#dtab-config button[onclick="saveLogThemes()"]');
  if (btn) { btn.disabled = true; }
  try {
    await DB.replaceAll('log_themes', S.draftLogThemes.map(temaParaBanco),
                        { escopo: M.log_themes.map(t => t.id) });
    M.log_themes = await DB.select('log_themes');
    if (DB.online && !S.user) {
      const via = await DB.select('v_log_themes');
      if (via.length) M.log_themes = via;
    }
    S.draftLogThemes = null;
    renderCfgLogThemes(); renderLogDash();
    toast('Temas salvos com sucesso!', 'green');
  } catch (e) {
    // antes o erro subia sem tratamento: a tela ficava igual e
    // o administrador não tinha como saber que nada foi gravado
    toast('Não foi possível salvar: ' + e.message, 'red');
    console.error('[temas]', e);
  } finally {
    if (btn) btn.disabled = false;
  }
}

/* -- temas pesquisa -- */
function renderCfgSurvThemes() {
  const ver = currentVersion();
  if (!S.draftSurvThemes) S.draftSurvThemes = JSON.parse(JSON.stringify(ver ? ver.themes : []));
  $('cfg-surv-themes').innerHTML = S.draftSurvThemes.map((t, ti) => `
    <div class="theme-editor-item">
      <div class="theme-editor-header clickable" onclick="toggleBody('sv-${ti}',this)">
        <div class="ico-pick" onclick="event.stopPropagation()">
          <button class="ico-pick-btn" onclick="toggleIcoPickSv(${ti})" title="Trocar ícone">${temaIco(t.icon, 17)}</button>
          <div class="ico-pick-menu" id="icopicksv-${ti}">
            ${ICO_TEMA.map(([n, lbl]) => `<button class="ico-opt ${t.icon === n ? 'sel' : ''}" title="${lbl}"
              onclick="setSurvIco(${ti},'${n}')">${ico(n, 17)}</button>`).join('')}
          </div>
        </div>
        <input class="theme-editor-name-input" value="${esc(t.label)}" onclick="event.stopPropagation()" oninput="S.draftSurvThemes[${ti}].label=this.value">
        <span style="font-size:11px;color:var(--text3)">${(t.questions || []).length} pergunta${(t.questions || []).length !== 1 ? 's' : ''}</span>
        <button class="btn-icon del" title="Remover tema" onclick="event.stopPropagation();removeSurvTheme(${ti})">${ico('lixeira', 14)}</button>
        <span class="theme-editor-toggle">▾</span>
      </div>
      <div class="theme-editor-body" id="sv-${ti}">
        ${(t.questions || []).map((q, qi) => `
          <div class="question-editor-row">
            <span class="qe-num">${qi + 1}.</span>
            <input value="${esc(q)}" oninput="S.draftSurvThemes[${ti}].questions[${qi}]=this.value" placeholder="Digite a pergunta...">
            <button class="btn-icon del" title="Remover pergunta" onclick="removeSurvQuestion(${ti},${qi})">${ico('lixeira', 13)}</button>
          </div>`).join('')}
        <button class="btn-secondary" style="font-size:12px;padding:7px 14px;margin-top:6px" onclick="addSurvQuestion(${ti})">+ Adicionar Pergunta</button>
      </div>
    </div>`).join('') || noData('Nenhum tema cadastrado.');
}
function toggleBody(id, hdr) {
  const b = $(id); if (!b) return;
  b.classList.toggle('open');
  const a = hdr.querySelector('.theme-editor-toggle'); if (a) a.classList.toggle('open');
}
function toggleIcoPickSv(i) {
  const m = $('icopicksv-' + i);
  const aberto = m.classList.contains('open');
  document.querySelectorAll('.ico-pick-menu').forEach(x => x.classList.remove('open'));
  if (!aberto) m.classList.add('open');
}
function setSurvIco(i, nome) {
  S.draftSurvThemes[i].icon = nome;
  renderCfgSurvThemes();
}

function addSurvTheme() {
  if (!S.draftSurvThemes) S.draftSurvThemes = JSON.parse(JSON.stringify(currentVersion().themes));
  S.draftSurvThemes.push({ id: 'st_' + Math.random().toString(36).slice(2, 9), label: 'Novo Tema', icon: 'lista', questions: ['Digite a primeira pergunta'] });
  renderCfgSurvThemes();
  toast('Tema adicionado. Expanda para editar as perguntas.', 'blue');
}
function removeSurvTheme(i) {
  S.draftSurvThemes.splice(i, 1);
  renderCfgSurvThemes();
}
function addSurvQuestion(ti) {
  if (!S.draftSurvThemes[ti].questions) S.draftSurvThemes[ti].questions = [];
  S.draftSurvThemes[ti].questions.push('Nova pergunta');
  renderCfgSurvThemes();
  const b = $('sv-' + ti); if (b) b.classList.add('open');
}
function removeSurvQuestion(ti, qi) {
  if (S.draftSurvThemes[ti].questions.length <= 1) { toast('Cada tema precisa de ao menos uma pergunta.', 'orange'); return; }
  S.draftSurvThemes[ti].questions.splice(qi, 1);
  renderCfgSurvThemes();
  const b = $('sv-' + ti); if (b) b.classList.add('open');
}
async function saveSurvThemes() {
  if (!S.draftSurvThemes || !S.draftSurvThemes.length) { toast('Cadastre ao menos um tema.', 'orange'); return; }
  const last = M.survey_theme_versions[M.survey_theme_versions.length - 1];
  for (const v of M.survey_theme_versions) {
    if (v.is_current) { await DB.update('survey_theme_versions', v.id, { is_current: false }); v.is_current = false; }
  }
  const nq = S.draftSurvThemes.reduce((a, t) => a + (t.questions || []).length, 0);
  const rec = await DB.insert('survey_theme_versions', {
    version: (last ? last.version : 0) + 1,
    description: `${S.draftSurvThemes.length} tema${S.draftSurvThemes.length !== 1 ? 's' : ''} · ${nq} perguntas`,
    themes: JSON.parse(JSON.stringify(S.draftSurvThemes)), is_current: true,
  });
  M.survey_theme_versions.push(rec);
  S.draftSurvThemes = null;
  renderCfgSurvThemes(); renderVersionHistory(); renderSurvDash();
  toast('Nova versão criada! Respostas anteriores preservadas.', 'green');
}
function renderVersionHistory() {
  $('cfg-version-history').innerHTML = [...M.survey_theme_versions].sort((a, b) => b.version - a.version).map(v => {
    const n = M.survey_responses.filter(r => r.version === v.version).length;
    return `<div class="version-row ${v.is_current ? 'current' : ''}">
      <div class="version-num">${v.is_current ? '<span class="version-badge">Atual</span>' : 'V' + v.version}</div>
      <div class="version-date">${fmtDate(v.created_at)}</div>
      <div class="version-desc">${esc(v.description)} · <strong>${n}</strong> resposta${n !== 1 ? 's' : ''}</div>
      ${!v.is_current ? `<button class="btn-restore" onclick="restoreVersion(${v.version})">↩ Restaurar</button>`
        : '<span style="font-size:11px;color:var(--blue2);font-weight:700">Em uso</span>'}</div>`;
  }).join('');
}
function restoreVersion(n) {
  confirmAction('Restaurar versão', `Restaurar a V${n} como versão ativa? A versão atual fica preservada no histórico.`, async () => {
    const v = M.survey_theme_versions.find(x => x.version === n); if (!v) return;
    S.draftSurvThemes = JSON.parse(JSON.stringify(v.themes));
    await saveSurvThemes();
    toast('Versão V' + n + ' restaurada!', 'green');
  });
}

/* ══════════ EXPORTAÇÃO ══════════ */
function exportCSV() {
  const rows = [['ID', 'CD', 'Tema', 'Assunto', 'Detalhe', 'Local', 'Criticidade', 'Prazo(h)', 'Supervisor',
    'Autor', 'Matrícula', 'Turno', 'Criado em', 'Status', 'Tratado em', 'Tratado por', 'Devolutiva', 'No prazo']];
  visibleOccurrences().sort((a, b) => toMs(b.created_at) - toMs(a.created_at)).forEach(o => {
    const t = byId(M.log_themes, o.theme_id) || { label: '—' };
    const c = slaInfo(o.sla_hours || 72);
    const s = byId(M.profiles, o.supervisor_id);
    const onTime = o.status === 'done' ? (toMs(o.resolved_at) <= prazoDe(o) ? 'Sim' : 'Não') : '';
    rows.push([o.id, o.cd, t.label, o.title, o.description, o.location || '', c.label || '', o.sla_hours,
      s ? s.name : '', o.author_name, o.author_matricula, o.author_shift || '',
      new Date(toMs(o.created_at)).toLocaleString('pt-BR'), o.status === 'done' ? 'Tratado' : 'Aberto',
      o.resolved_at ? new Date(toMs(o.resolved_at)).toLocaleString('pt-BR') : '', o.resolved_by || '',
      o.resolution_note || '', onTime]);
  });
  const csv = rows.map(r => r.map(c => `"${String(c == null ? '' : c).replace(/"/g, '""')}"`).join(';')).join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'voz-operacao-' + new Date().toISOString().slice(0, 10) + '.csv';
  a.click();
  toast('CSV exportado!', 'green');
}

/* ══════════ RELATÓRIOS EM PDF ══════════ */
/* Gera o relatório da aba que estiver aberta no momento. */

function activeDashTab() {
  const el = document.querySelector('.dash-panel.active');
  return el ? el.id.replace('dtab-', '') : 'logistica';
}

function pdfShell(titulo, subtitulo, corpo, paisagem) {
  const cdLabel = (S.dashCd === REGIONAL || S.dashCd === 'TODOS') ? 'Regional — todos os CDs' : S.dashCd;
  const w = window.open('', '_blank');
  w.document.write(`<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">
    <title>${esc(titulo)} — Voz da Operação</title><style>
    @page{size:A4 ${paisagem ? 'landscape' : 'portrait'};margin:12mm}
    *{box-sizing:border-box;margin:0;padding:0;-webkit-print-color-adjust:exact;print-color-adjust:exact}
    body{font-family:'Segoe UI',Arial,sans-serif;color:#0d1f38;font-size:11px;padding:4mm}
    .hd{display:flex;justify-content:space-between;align-items:flex-end;border-bottom:3px solid #04336b;padding-bottom:9px;margin-bottom:14px}
    h1{font-size:20px;color:#04336b}
    .sub{font-size:12px;color:#3a5572;margin-top:2px}
    .meta{font-size:10px;color:#7a93b0;text-align:right;line-height:1.5}
    h2{font-size:13px;color:#04336b;margin:15px 0 7px;padding-bottom:4px;border-bottom:1.5px solid #cddaee}
    .kpis{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:4px}
    .kpi{border:1.5px solid #cddaee;border-radius:8px;padding:9px 14px;min-width:100px}
    .kpi .v{font-size:19px;font-weight:800;color:#0f5bbf;line-height:1}
    .kpi .l{font-size:9.5px;color:#7a93b0;margin-top:3px}
    .kpi.red .v{color:#c01c1c}.kpi.green .v{color:#0e7a45}.kpi.orange .v{color:#c47800}
    table{width:100%;border-collapse:collapse;margin-top:6px}
    th{background:#e8f2fd;color:#04336b;font-size:9px;text-transform:uppercase;letter-spacing:.4px;padding:6px;text-align:left;border-bottom:1.5px solid #cddaee}
    td{padding:6px;border-bottom:1px solid #e4ecf7;vertical-align:top;font-size:10px}
    .dim{color:#7a93b0;font-size:9px}
    .r-exp{background:#fdeaea}.r-ok{background:#f4fcf8}.r-warn{background:#fff8e8}
    .two{display:flex;gap:16px}.two>div{flex:1}
    .bar{height:7px;background:#e4ecf7;border-radius:4px;overflow:hidden;min-width:60px}
    .bar>i{display:block;height:100%;background:#0f5bbf;border-radius:4px}
    .tagx{display:inline-block;padding:2px 8px;border-radius:20px;font-size:9px;font-weight:700}
    .t-ok{background:#e6f5ee;color:#0e7a45}.t-no{background:#fdeaea;color:#c01c1c}
    .t-md{background:#fff3da;color:#c47800}
    .foot{margin-top:16px;padding-top:8px;border-top:1.5px solid #cddaee;font-size:9px;color:#7a93b0;text-align:center}
    </style></head><body>
    <div class="hd"><div><h1> ${esc(titulo)}</h1>
      <div class="sub">Voz da Operação · ${esc(cdLabel)}</div></div>
      <div class="meta">${esc(subtitulo)}<br>Emitido em ${new Date().toLocaleString('pt-BR')}<br> Por ${esc(S.user.name)} · ${ROLE_LABEL[S.user.role]}</div></div>
    ${corpo}
    <div class="foot">Voz da Operação · Lactalis Brasil — documento gerado automaticamente</div>
    <script>window.onload=()=>setTimeout(()=>window.print(),500)<\/script>
    </body></html>`);
  w.document.close();
  toast('Use "Salvar como PDF" na janela de impressão.', 'blue');
}

function exportPDF() {
  const tab = activeDashTab();
  const fn = {
    logistica:    pdfLogistica,
    participacao: pdfParticipacao,
    pesquisa:     pdfPesquisa,
    votos:        pdfVotacao,
    eleicoes:     pdfEleicoes,
    rodadas:      pdfRodadas,
  }[tab];
  if (!fn) { toast('Esta aba não gera relatório em PDF.', 'orange'); return; }
  fn();
}

/* ---- Logística ---- */
function pdfLogistica() {
  const l = visibleOccurrences();
  const total = l.length, done = l.filter(o => o.status === 'done').length;
  const open = l.filter(o => o.status === 'open').length;
  const exp = l.filter(o => o.status === 'open' && remaining(o) <= 0).length;
  const onTime = l.filter(o => o.status === 'done' && toMs(o.resolved_at) <= prazoDe(o)).length;

  const stats = agruparPorTema(l, false);

  const sups = M.profiles.filter(u => ['supervisor','coordenador'].includes(u.role)).map(u => {
    const all = l.filter(o => o.supervisor_id === u.id);
    const d = all.filter(o => o.status === 'done').length;
    const e = all.filter(o => o.status === 'open' && remaining(o) <= 0).length;
    return { name: u.name, total: all.length, done: d, expired: e, pct: all.length ? Math.round(d / all.length * 100) : 0 };
  }).filter(x => x.total > 0).sort((a, b) => b.total - a.total);

  const linhas = l.sort((a, b) => toMs(b.created_at) - toMs(a.created_at)).slice(0, 120).map(o => {
    const t = byId(M.log_themes, o.theme_id) || { label: '—' };
    const c = slaInfo(o.sla_hours || 72);
    const sp = byId(M.profiles, o.supervisor_id);
    const st = o.status === 'done' ? 'Tratado' : (remaining(o) <= 0 ? 'VENCIDO' : 'Em aberto');
    return `<tr class="${st === 'VENCIDO' ? 'r-exp' : st === 'Tratado' ? 'r-ok' : ''}">
      <td>${esc(o.cd.replace('CD ', ''))}</td><td>${esc(t.label)}</td>
      <td><strong>${esc(o.title)}</strong><br><span class="dim">${esc(o.description)}</span></td>
      <td>${c.label || ''}<br><span class="dim">${o.sla_hours}h</span></td>
      <td>${esc(sp ? sp.name : '—')}${o.reassigned_at ? '<br><span class="dim">transferido</span>' : ''}</td>
      <td>${esc(o.author_name)}<br><span class="dim">${esc(o.author_matricula)}</span></td>
      <td>${fmtDate(o.created_at)}</td><td><strong>${st}</strong></td></tr>`;
  }).join('');

  pdfShell('Pontos de Atenção', 'Relatório de logística', `
    <div class="kpis">
      <div class="kpi"><div class="v">${total}</div><div class="l">Total</div></div>
      <div class="kpi"><div class="v">${open}</div><div class="l">Em aberto</div></div>
      <div class="kpi green"><div class="v">${done}</div><div class="l">Tratados</div></div>
      <div class="kpi red"><div class="v">${exp}</div><div class="l">Vencidos</div></div>
      <div class="kpi"><div class="v">${total ? Math.round(done / total * 100) : 0}%</div><div class="l">Resolução</div></div>
      <div class="kpi"><div class="v">${done ? Math.round(onTime / done * 100) : 0}%</div><div class="l">No prazo</div></div>
    </div>
    <div class="two">
      <div><h2>Por tema</h2><table><thead><tr><th>Tema</th><th>Total</th><th>Tratados</th><th>%</th></tr></thead><tbody>
        ${stats.length ? stats.map(s => `<tr><td>${esc(s.label)}</td><td>${s.total}</td><td>${s.done}</td><td><strong>${s.pct}%</strong></td></tr>`).join('') : '<tr><td colspan="4" class="dim">Sem dados</td></tr>'}
      </tbody></table></div>
      <div><h2>Por supervisor</h2><table><thead><tr><th>Supervisor</th><th>Total</th><th>Tratados</th><th>Vencidos</th></tr></thead><tbody>
        ${sups.length ? sups.map(s => `<tr class="${s.expired ? 'r-exp' : ''}"><td>${esc(s.name)}</td><td>${s.total}</td><td>${s.done}</td><td>${s.expired || '—'}</td></tr>`).join('') : '<tr><td colspan="4" class="dim">Sem dados</td></tr>'}
      </tbody></table></div>
    </div>
    <h2>Detalhamento${l.length > 120 ? ' (120 mais recentes)' : ''}</h2>
    <table><thead><tr><th>CD</th><th>Tema</th><th>Assunto</th><th>Criticidade</th><th>Responsável</th><th>Registrado por</th><th>Data</th><th>Status</th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="8" class="dim">Nenhum ponto registrado</td></tr>'}</tbody></table>`, true);
}

/* ---- Participação na pesquisa ---- */
function pdfParticipacao() {
  const rd = S._partRound;
  if (!rd) { toast('Nenhuma rodada para relatar.', 'orange'); return; }
  const emps = M.employees.filter(e => dashCds().includes(e.cd) && e.active !== false);
  const parts = M.survey_participations.filter(p => p.round_id === rd.id);
  const pct = emps.length ? Math.round(parts.length / emps.length * 100) : 0;

  const porTurno = SHIFTS.map(sh => {
    const e = emps.filter(x => x.shift === sh);
    const p = parts.filter(x => x.shift === sh).length;
    return { sh, tot: e.length, p, pct: e.length ? Math.round(p / e.length * 100) : 0 };
  }).filter(x => x.tot > 0);

  const linhas = emps.map(e => {
    const p = parts.find(x => x.matricula === e.matricula);
    const h = employeeHistory(e);
    const hp = h.total ? Math.round(h.done / h.total * 100) : 0;
    return { e, p, h, hp };
  }).sort((a, b) => (a.p ? 1 : 0) - (b.p ? 1 : 0) || a.e.name.localeCompare(b.e.name))
    .map(r => `<tr class="${r.p ? 'r-ok' : 'r-warn'}">
      <td><strong>${esc(r.e.matricula)}</strong></td><td>${esc(r.e.name)}</td>
      <td>${esc(r.e.job_title || '—')}</td><td>${esc(r.e.shift)}</td>
      <td>${esc(r.e.cd.replace('CD ', ''))}</td>
      <td><span class="tagx ${r.p ? 't-ok' : 't-no'}">${r.p ? 'Participou' : 'Falta'}</span></td>
      <td>${r.h.done}/${r.h.total} <span class="dim">(${r.hp}%)</span></td></tr>`).join('');

  pdfShell('Participação na Pesquisa', esc(rd.title), `
    <div class="kpis">
      <div class="kpi green"><div class="v">${parts.length}</div><div class="l">Participaram</div></div>
      <div class="kpi red"><div class="v">${emps.length - parts.length}</div><div class="l">Faltam</div></div>
      <div class="kpi"><div class="v">${emps.length}</div><div class="l">Colaboradores</div></div>
      <div class="kpi"><div class="v">${pct}%</div><div class="l">Adesão</div></div>
    </div>
    <h2>Adesão por turno</h2>
    <table><thead><tr><th>Turno</th><th>Participaram</th><th>Total</th><th>Adesão</th></tr></thead><tbody>
      ${porTurno.map(t => `<tr><td>${esc(t.sh)}</td><td>${t.p}</td><td>${t.tot}</td>
        <td><div class="bar"><i style="width:${t.pct}%"></i></div> ${t.pct}%</td></tr>`).join('')}
    </tbody></table>
    <h2>Colaboradores</h2>
    <table><thead><tr><th>Matrícula</th><th>Nome</th><th>Função</th><th>Turno</th><th>CD</th><th>Rodada atual</th><th>Histórico</th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="7" class="dim">Nenhum colaborador</td></tr>'}</tbody></table>`, true);
}

/* ---- Resultados da pesquisa ---- */
function pdfPesquisa() {
  const cds = dashCds();
  const res = M.survey_responses.filter(r => cds.includes(r.cd));
  const ver = currentVersion();
  const stats = surveyStatsFor(res, ver ? ver.themes : []);
  if (!stats.length) { toast('Nenhuma resposta para relatar.', 'orange'); return; }

  const tc = stats.reduce((a, s) => a + s.count, 0);
  const avg = stats.reduce((a, s) => a + s.avg * s.count, 0) / tc;
  const sat = Math.round(stats.reduce((a, s) => a + s.sat * s.count, 0) / tc);
  const sorted = [...stats].sort((a, b) => b.avg - a.avg);

  const sugs = res.filter(r => r.suggestion).sort((a, b) => toMs(b.created_at) - toMs(a.created_at));

  pdfShell('Resultados da Pesquisa', 'Clima organizacional', `
    <div class="kpis">
      <div class="kpi"><div class="v">${res.length}</div><div class="l">Respostas</div></div>
      <div class="kpi"><div class="v">${avg.toFixed(1)}</div><div class="l">Média geral</div></div>
      <div class="kpi"><div class="v">${sat}%</div><div class="l">Satisfação</div></div>
      <div class="kpi green"><div class="v" style="font-size:13px">${esc(sorted[0].label)}</div><div class="l">Melhor tema</div></div>
      <div class="kpi red"><div class="v" style="font-size:13px">${esc(sorted[sorted.length - 1].label)}</div><div class="l">Mais crítico</div></div>
    </div>
    <h2>Indicadores por tema</h2>
    <table><thead><tr><th>Tema</th><th>Média</th><th>Satisfação</th><th>Respondentes</th><th>Distribuição</th></tr></thead><tbody>
      ${sorted.map(s => `<tr><td><strong>${esc(s.label)}</strong></td>
        <td>${s.avg.toFixed(1)}</td><td>${s.sat}%</td><td>${s.responders}</td>
        <td><div class="bar"><i style="width:${Math.round(s.avg / 5 * 100)}%"></i></div></td></tr>`).join('')}
    </tbody></table>
    <h2>Sugestões recebidas (${sugs.length})</h2>
    <table><thead><tr><th style="width:78%">Sugestão</th><th>CD</th><th>Data</th></tr></thead><tbody>
      ${sugs.length ? sugs.slice(0, 100).map(r => `<tr><td><em>"${esc(r.suggestion)}"</em></td>
        <td>${esc(r.cd.replace('CD ', ''))}</td><td class="dim">${fmtDate(r.created_at)}</td></tr>`).join('')
        : '<tr><td colspan="3" class="dim">Nenhuma sugestão registrada</td></tr>'}
    </tbody></table>`, false);
}

/* ---- Votação ---- */
function pdfVotacao() {
  const el = S._voteElection;
  if (!el) { toast('Nenhuma eleição para relatar.', 'orange'); return; }
  const cands = candidatesOf(el.id), tally = tallyFor(el.id);
  const votes = validVotes(el.id);
  const emps = M.employees.filter(e => e.cd === el.cd && e.active !== false);
  const pct = emps.length ? Math.round(votes.length / emps.length * 100) : 0;
  const maxV = Math.max(...Object.values(tally), 1);
  const part = participationOf(el.id);

  const linhas = emps.map(e => {
    const v = part.find(x => x.voter_matricula === e.matricula && x.status === 'valid');
    return { e, v };
  }).sort((a, b) => (a.v ? 1 : 0) - (b.v ? 1 : 0) || a.e.name.localeCompare(b.e.name))
    .map(r => `<tr class="${r.v ? 'r-ok' : 'r-warn'}">
      <td><strong>${esc(r.e.matricula)}</strong></td><td>${esc(r.e.name)}</td>
      <td>${esc(r.e.shift)}</td>
      <td><span class="tagx ${r.v ? 't-ok' : 't-no'}">${r.v ? 'Votou' : 'Falta votar'}</span></td>
      <td class="dim">${r.v ? fmtDate(r.v.created_at) : '—'}</td></tr>`).join('');

  pdfShell('Eleição de Porta-Voz', esc(el.title), `
    <div class="kpis">
      <div class="kpi"><div class="v">${votes.length}</div><div class="l">Votos válidos</div></div>
      <div class="kpi"><div class="v">${emps.length}</div><div class="l">Aptos</div></div>
      <div class="kpi"><div class="v">${pct}%</div><div class="l">Adesão</div></div>
      <div class="kpi"><div class="v">${cands.length}</div><div class="l">Candidatos</div></div>
    </div>
    <h2>Apuração</h2>
    <table><thead><tr><th>Candidato</th><th>Turno</th><th>Votos</th><th>%</th><th>Distribuição</th></tr></thead><tbody>
      ${cands.sort((a, b) => (tally[b.id] || 0) - (tally[a.id] || 0)).map(c => {
        const v = tally[c.id] || 0;
        return `<tr><td><strong>${esc(c.name)}</strong></td><td>${esc(c.shift)}</td>
          <td>${v}</td><td>${votes.length ? Math.round(v / votes.length * 100) : 0}%</td>
          <td><div class="bar"><i style="width:${Math.round(v / maxV * 100)}%"></i></div></td></tr>`;
      }).join('') || '<tr><td colspan="5" class="dim">Nenhum candidato</td></tr>'}
    </tbody></table>
    <h2>Participação</h2>
    <p class="dim" style="margin-bottom:4px">O voto é secreto: esta lista mostra apenas quem participou, nunca em quem votou.</p>
    <table><thead><tr><th>Matrícula</th><th>Nome</th><th>Turno</th><th>Status</th><th>Quando</th></tr></thead>
    <tbody>${linhas || '<tr><td colspan="5" class="dim">Nenhum colaborador</td></tr>'}</tbody></table>`, false);
}

/* ---- Histórico de eleições ---- */
function pdfEleicoes() {
  const hist = M.elections.filter(e => dashCds().includes(e.cd)).sort((a, b) => toMs(b.created_at) - toMs(a.created_at));
  if (!hist.length) { toast('Nenhuma eleição cadastrada.', 'orange'); return; }
  pdfShell('Histórico de Eleições', 'Porta-vozes por período', `
    ${hist.map(e => `
      <h2>${esc(e.title)} — ${esc(e.cd)} ${e.status === 'open' ? '<span class="tagx t-md">Em andamento</span>' : ''}</h2>
      <p class="dim">Aberta em ${fmtDateFull(e.created_at)}${e.closed_at ? ' · encerrada em ' + fmtDateFull(e.closed_at) : ''} · ${e.total_votes || 0} votos</p>
      <table><thead><tr><th>Turno</th><th>Porta-voz eleito</th><th>Setor</th><th>Votos</th></tr></thead><tbody>
        ${(e.winners || []).length ? e.winners.map(w => `<tr class="r-ok"><td>${esc(w.shift)}</td>
          <td><strong>${esc(w.name)}</strong></td><td>${esc(w.sector || '—')}</td><td>${w.votes}</td></tr>`).join('')
          : '<tr><td colspan="4" class="dim">Sem eleitos registrados</td></tr>'}
      </tbody></table>`).join('')}`, false);
}

/* ---- Histórico de rodadas ---- */
function pdfRodadas() {
  const rounds = M.survey_rounds.filter(r => dashCds().includes(r.cd)).sort((a, b) => toMs(b.created_at) - toMs(a.created_at));
  if (!rounds.length) { toast('Nenhuma rodada cadastrada.', 'orange'); return; }
  pdfShell('Rodadas de Pesquisa', 'Histórico trimestral', `
    <table><thead><tr><th>Rodada</th><th>CD</th><th>Período</th><th>Versão</th><th>Respostas</th><th>Adesão</th><th>Média</th><th>Status</th></tr></thead><tbody>
    ${rounds.map(r => {
      const res = M.survey_responses.filter(x => x.round_id === r.id);
      const parts = M.survey_participations.filter(x => x.round_id === r.id).length;
      const base = M.employees.filter(e => e.cd === r.cd && e.active !== false).length;
      const ver = M.survey_theme_versions.find(v => v.version === r.theme_version);
      const st = ver ? surveyStatsFor(res, ver.themes) : [];
      const tc = st.reduce((a, s) => a + s.count, 0);
      const avg = tc ? st.reduce((a, s) => a + s.avg * s.count, 0) / tc : 0;
      return `<tr class="${r.status === 'open' ? 'r-warn' : ''}">
        <td><strong>${esc(r.title)}</strong></td><td>${esc(r.cd.replace('CD ', ''))}</td>
        <td class="dim">${fmtDateFull(r.created_at)}${r.closed_at ? ' a ' + fmtDateFull(r.closed_at) : ''}</td>
        <td>V${r.theme_version}</td><td>${res.length}</td>
        <td>${base ? Math.round(parts / base * 100) : 0}%</td>
        <td>${avg ? avg.toFixed(1) : '—'}</td>
        <td>${r.status === 'open' ? '<span class="tagx t-md">Aberta</span>' : '<span class="tagx t-ok">Encerrada</span>'}</td></tr>`;
    }).join('')}
    </tbody></table>`, true);
}

/* ══════════ GERAR INDICADORES (PDF e PowerPoint) ══════════ */

function openIndicadores() {
  renderIndicResumo();
  $('ind-status').textContent = '';
  openModal('modal-indic');
}

/* Consolida os números dos três canais no período escolhido. */
function coletarIndicadores() {
  const dias = +$('ind-periodo').value;
  const corte = dias ? Date.now() - dias * DAY : 0;
  const cds = dashCds();

  const occ = M.occurrences.filter(o => cds.includes(o.cd) && toMs(o.created_at) >= corte);
  const done = occ.filter(o => o.status === 'done');
  const abertos = occ.filter(o => o.status === 'open');
  const vencidos = abertos.filter(o => remaining(o) <= 0);
  const noPrazo = done.filter(o => toMs(o.resolved_at) <= prazoDe(o));
  const prorrog = occ.filter(o => prorrogado(o));
  const tempoMedio = done.length
    ? done.reduce((a, o) => a + (toMs(o.resolved_at) - toMs(o.created_at)), 0) / done.length / H : 0;
  const respMedio = done.filter(o => o.first_response_at).length
    ? done.filter(o => o.first_response_at)
        .reduce((a, o) => a + (toMs(o.first_response_at) - toMs(o.created_at)), 0)
        / done.filter(o => o.first_response_at).length / H : 0;

  // Cada CD tem sua própria linha de temas; no relatório interessa o
  // assunto, não o registro. Agrupa pelo rótulo para não repetir "Limpeza".
  const rotulo = o => (byId(M.log_themes, o.theme_id) || { label: '—' }).label;
  const porTema = uniq(occ.map(rotulo)).map(label => {
    const all = occ.filter(o => rotulo(o) === label);
    const d = all.filter(o => o.status === 'done').length;
    return { label, total: all.length, done: d,
             pct: all.length ? Math.round(d / all.length * 100) : 0 };
  }).sort((a, b) => b.total - a.total || a.label.localeCompare(b.label));

  const porCd = cds.map(cd => {
    const all = occ.filter(o => o.cd === cd);
    const d = all.filter(o => o.status === 'done').length;
    const v = all.filter(o => o.status === 'open' && remaining(o) <= 0).length;
    return { cd, total: all.length, done: d, vencidos: v,
             pct: all.length ? Math.round(d / all.length * 100) : 0 };
  }).filter(x => x.total > 0);

  // pesquisa
  const res = M.survey_responses.filter(r => cds.includes(r.cd) && toMs(r.created_at) >= corte);
  const ver = currentVersion();
  const stats = surveyStatsFor(res, ver ? ver.themes : []);
  const tc = stats.reduce((a, x) => a + x.count, 0);
  const media = tc ? stats.reduce((a, x) => a + x.avg * x.count, 0) / tc : 0;
  const satisf = tc ? Math.round(stats.reduce((a, x) => a + x.sat * x.count, 0) / tc) : 0;
  const parts = M.survey_participations.filter(p => cds.includes(p.cd) && toMs(p.created_at) >= corte);
  const aptos = M.employees.filter(e => (cds.includes(e.cd) || e.cd === REGIONAL) && e.active !== false).length;

  // votação
  const eleicoes = M.elections.filter(e => cds.includes(e.cd));
  const eleitos = eleicoes.filter(e => e.status === 'closed')
    .flatMap(e => (e.winners || []).map(w => ({ ...w, cd: e.cd, titulo: e.title })));

  return {
    dias, periodo: dias ? `Últimos ${dias} dias` : 'Histórico completo',
    cds, cdLabel: (S.dashCd === REGIONAL || S.dashCd === 'TODOS') ? 'Regional — todos os CDs' : S.dashCd,
    total: occ.length, done: done.length, abertos: abertos.length, vencidos: vencidos.length,
    pctResol: occ.length ? Math.round(done.length / occ.length * 100) : 0,
    pctPrazo: done.length ? Math.round(noPrazo.length / done.length * 100) : 0,
    prorrog: prorrog.length, tempoMedio: Math.round(tempoMedio), respMedio: Math.round(respMedio),
    porTema, porCd,
    survRespostas: res.length, survMedia: media, survSatisf: satisf,
    survAdesao: aptos ? Math.round(parts.length / aptos * 100) : 0,
    survStats: [...stats].sort((a, b) => b.avg - a.avg),
    sugestoes: res.filter(r => r.suggestion).length,
    eleitos, aptos,
  };
}

function renderIndicResumo() {
  const d = coletarIndicadores();
  $('ind-resumo').innerHTML = `
    <div class="cb-label">${esc(d.cdLabel)} · ${esc(d.periodo)}</div>
    <div class="ind-chips">
      <span class="ind-chip">${d.total} ponto${d.total !== 1 ? 's' : ''}</span>
      <span class="ind-chip ok">${d.pctResol}% resolvidos</span>
      ${d.vencidos ? `<span class="ind-chip bad">${d.vencidos} vencido${d.vencidos > 1 ? 's' : ''}</span>` : ''}
      <span class="ind-chip">${d.survRespostas} resposta${d.survRespostas !== 1 ? 's' : ''} de pesquisa</span>
      ${d.eleitos.length ? `<span class="ind-chip">${d.eleitos.length} porta-voz(es)</span>` : ''}
    </div>`;
}

/* ---- PDF ---- */
function gerarIndicadoresPDF(d) {
  const linha = (r, v, destaque) =>
    `<tr><td>${esc(r)}</td><td style="text-align:right;font-weight:${destaque ? 800 : 600};
      ${destaque ? 'color:' + destaque : ''}">${v}</td></tr>`;

  pdfShell('Indicadores Gerais', esc(d.periodo), `
    <div class="kpis">
      <div class="kpi"><div class="v">${d.total}</div><div class="l">Pontos registrados</div></div>
      <div class="kpi green"><div class="v">${d.pctResol}%</div><div class="l">Taxa de resolução</div></div>
      <div class="kpi ${d.pctPrazo >= 80 ? 'green' : 'orange'}"><div class="v">${d.pctPrazo}%</div><div class="l">Concluídos no prazo</div></div>
      <div class="kpi red"><div class="v">${d.vencidos}</div><div class="l">Vencidos em aberto</div></div>
      <div class="kpi"><div class="v">${d.tempoMedio}h</div><div class="l">Tempo médio</div></div>
      <div class="kpi"><div class="v">${d.respMedio}h</div><div class="l">1ª resposta</div></div>
    </div>

    <div class="two">
      <div><h2>Por Centro de Distribuição</h2>
        <table><thead><tr><th>CD</th><th>Total</th><th>Tratados</th><th>Vencidos</th><th>%</th></tr></thead><tbody>
        ${d.porCd.length ? d.porCd.map(c => `<tr class="${c.vencidos ? 'r-exp' : ''}">
          <td><strong>${esc(c.cd)}</strong></td><td>${c.total}</td><td>${c.done}</td>
          <td>${c.vencidos || '—'}</td><td><strong>${c.pct}%</strong></td></tr>`).join('')
          : '<tr><td colspan="5" class="dim">Sem dados</td></tr>'}
        </tbody></table></div>
      <div><h2>Por tema</h2>
        <table><thead><tr><th>Tema</th><th>Total</th><th>Tratados</th><th>%</th></tr></thead><tbody>
        ${d.porTema.length ? d.porTema.slice(0, 10).map(t => `<tr>
          <td>${esc(t.label)}</td><td>${t.total}</td><td>${t.done}</td>
          <td><strong>${t.pct}%</strong></td></tr>`).join('')
          : '<tr><td colspan="4" class="dim">Sem dados</td></tr>'}
        </tbody></table></div>
    </div>

    <h2>Pesquisa de clima</h2>
    <div class="two">
      <div><table><tbody>
        ${linha('Respostas recebidas', d.survRespostas)}
        ${linha('Adesão dos colaboradores', d.survAdesao + '%')}
        ${linha('Média geral (1 a 5)', d.survMedia ? d.survMedia.toFixed(1) : '—',
                d.survMedia >= 4 ? '#0e7a45' : d.survMedia >= 3 ? '#c47800' : '#c01c1c')}
        ${linha('Satisfação', d.survSatisf + '%')}
        ${linha('Sugestões registradas', d.sugestoes)}
      </tbody></table></div>
      <div><table><thead><tr><th>Tema avaliado</th><th>Média</th><th>Satisfação</th></tr></thead><tbody>
        ${d.survStats.length ? d.survStats.map(x => `<tr>
          <td>${esc(x.label)}</td><td><strong>${x.avg.toFixed(1)}</strong></td>
          <td>${x.sat}%</td></tr>`).join('')
          : '<tr><td colspan="3" class="dim">Nenhuma resposta no período</td></tr>'}
      </tbody></table></div>
    </div>

    <h2>Porta-vozes eleitos</h2>
    <table><thead><tr><th>Nome</th><th>Turno</th><th>Setor</th><th>CD</th><th>Votos</th></tr></thead><tbody>
    ${d.eleitos.length ? d.eleitos.map(w => `<tr class="r-ok">
      <td><strong>${esc(w.name)}</strong></td><td>${esc(w.shift)}</td>
      <td>${esc(w.sector || '—')}</td><td>${esc(w.cd)}</td><td>${w.votes}</td></tr>`).join('')
      : '<tr><td colspan="5" class="dim">Nenhuma eleição encerrada</td></tr>'}
    </tbody></table>`, true);
}

/* ---- PowerPoint ---- */
function carregarPptx() {
  if (window.PptxGenJS) return Promise.resolve();
  return new Promise((ok, erro) => {
    const sc = document.createElement('script');
    sc.src = 'https://cdn.jsdelivr.net/npm/pptxgenjs@3.12.0/dist/pptxgen.bundle.js';
    sc.onload = ok;
    sc.onerror = () => erro(new Error('Não foi possível carregar o gerador de PowerPoint.'));
    document.head.appendChild(sc);
  });
}

const PPT = { navy: '0A2540', azul: '2563EB', verde: '16A34A', ambar: 'D97706',
              vermelho: 'DC2626', cinza: '64748B', claro: 'F6F8FB', branco: 'FFFFFF' };

async function gerarIndicadoresPPTX(d) {
  await carregarPptx();
  const p = new PptxGenJS();
  p.layout = 'LAYOUT_16x9';
  p.author = 'Voz da Operação';
  p.title  = 'Indicadores — Voz da Operação';

  const capaFundo = s => s.background = { color: PPT.navy };
  const rodape = (s, txt) => s.addText(txt, { x: 0.4, y: 5.05, w: 9.2, h: 0.3,
    fontSize: 9, color: PPT.cinza, align: 'left' });

  const titulo = (s, t, sub) => {
    s.addText(t, { x: 0.5, y: 0.34, w: 9, h: 0.5, fontSize: 24, bold: true, color: PPT.navy });
    if (sub) s.addText(sub, { x: 0.5, y: 0.84, w: 9, h: 0.3, fontSize: 12, color: PPT.cinza });
  };

  const cartao = (s, x, y, w, valor, rotulo, cor) => {
    s.addShape(p.ShapeType.roundRect, { x, y, w, h: 1.12, fill: { color: PPT.branco },
      line: { color: 'E2E8F0', width: 1 }, rectRadius: 0.08 });
    s.addText(String(valor), { x, y: y + 0.12, w, h: 0.55, fontSize: 28, bold: true,
      color: cor || PPT.navy, align: 'center' });
    s.addText(rotulo, { x, y: y + 0.68, w, h: 0.3, fontSize: 10, color: PPT.cinza, align: 'center' });
  };

  /* --- 1. Capa --- */
  let s = p.addSlide(); capaFundo(s);
  s.addText('VOZ DA OPERAÇÃO', { x: 0.7, y: 1.6, w: 8.6, h: 0.4, fontSize: 13,
    bold: true, color: '7D93AD', charSpacing: 2 });
  s.addText('Indicadores Gerais', { x: 0.7, y: 2.0, w: 8.6, h: 0.9, fontSize: 40,
    bold: true, color: PPT.branco });
  s.addText(`${d.cdLabel}  ·  ${d.periodo}`, { x: 0.7, y: 2.95, w: 8.6, h: 0.4,
    fontSize: 15, color: 'A8BDD2' });
  s.addText(`Emitido em ${new Date().toLocaleDateString('pt-BR')} por ${S.user.name}`,
    { x: 0.7, y: 4.6, w: 8.6, h: 0.3, fontSize: 10, color: '5A7390' });

  /* --- 2. Pontos de atenção --- */
  s = p.addSlide(); s.background = { color: PPT.claro };
  titulo(s, 'Pontos de Atenção', 'Visão consolidada do período');
  cartao(s, 0.5, 1.35, 1.75, d.total, 'Registrados');
  cartao(s, 2.4, 1.35, 1.75, d.done, 'Tratados', PPT.verde);
  cartao(s, 4.3, 1.35, 1.75, d.abertos, 'Em aberto');
  cartao(s, 6.2, 1.35, 1.75, d.vencidos, 'Vencidos', d.vencidos ? PPT.vermelho : PPT.verde);
  cartao(s, 8.1, 1.35, 1.4, d.pctResol + '%', 'Resolução', PPT.azul);
  cartao(s, 0.5, 2.65, 2.3, d.pctPrazo + '%', 'Concluídos no prazo',
    d.pctPrazo >= 80 ? PPT.verde : PPT.ambar);
  cartao(s, 2.95, 2.65, 2.3, d.tempoMedio + 'h', 'Tempo médio de tratativa');
  cartao(s, 5.4, 2.65, 2.3, d.respMedio + 'h', 'Até a 1ª resposta');
  cartao(s, 7.85, 2.65, 1.65, d.prorrog, 'Prorrogados', PPT.ambar);
  rodape(s, 'Prazo definido pelo tema: 24h, 48h, 72h ou 96h.');

  /* --- 3. Gráfico por tema --- */
  if (d.porTema.length) {
    s = p.addSlide(); s.background = { color: PPT.claro };
    titulo(s, 'Pontos por tema', 'Volume e percentual tratado');
    s.addChart(p.ChartType.bar, [{
      name: 'Registros',
      labels: d.porTema.slice(0, 8).map(t => t.label),
      values: d.porTema.slice(0, 8).map(t => t.total),
    }], { x: 0.5, y: 1.3, w: 5.4, h: 3.5, barDir: 'col', chartColors: [PPT.azul],
          showValue: true, dataLabelFontSize: 10, catAxisLabelFontSize: 9,
          valAxisLabelFontSize: 9, showLegend: false,
          valAxisMajorUnit: 1, valAxisMinVal: 0, valAxisLabelFormatCode: '0' });
    const linhas = [[
      { text: 'Tema', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' } } },
      { text: 'Total', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
      { text: '% tratado', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
    ], ...d.porTema.slice(0, 8).map(t => [
      { text: t.label }, { text: String(t.total), options: { align: 'center' } },
      { text: t.pct + '%', options: { align: 'center', bold: true,
        color: t.pct >= 80 ? PPT.verde : t.pct >= 50 ? PPT.ambar : PPT.vermelho } },
    ])];
    s.addTable(linhas, { x: 6.1, y: 1.3, w: 3.4, fontSize: 10, border: { pt: 0.5, color: 'E2E8F0' },
      rowH: 0.32, valign: 'middle' });
  }

  /* --- 4. Por CD --- */
  if (d.porCd.length) {
    s = p.addSlide(); s.background = { color: PPT.claro };
    titulo(s, 'Comparativo entre CDs', 'Volume, tratativa e pendências');
    const linhas = [[
      { text: 'Centro de Distribuição', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' } } },
      { text: 'Registrados', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
      { text: 'Tratados', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
      { text: 'Vencidos', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
      { text: '% resolução', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
    ], ...d.porCd.map(c => [
      { text: c.cd, options: { bold: true } },
      { text: String(c.total), options: { align: 'center' } },
      { text: String(c.done), options: { align: 'center' } },
      { text: c.vencidos ? String(c.vencidos) : '—',
        options: { align: 'center', color: c.vencidos ? PPT.vermelho : PPT.cinza, bold: !!c.vencidos } },
      { text: c.pct + '%', options: { align: 'center', bold: true,
        color: c.pct >= 80 ? PPT.verde : c.pct >= 50 ? PPT.ambar : PPT.vermelho } },
    ])];
    s.addTable(linhas, { x: 0.5, y: 1.4, w: 9, fontSize: 12, border: { pt: 0.5, color: 'E2E8F0' },
      rowH: 0.42, valign: 'middle' });
  }

  /* --- 5. Pesquisa de clima --- */
  s = p.addSlide(); s.background = { color: PPT.claro };
  titulo(s, 'Pesquisa de Clima', 'Percepção da operação');
  cartao(s, 0.5, 1.35, 2.15, d.survRespostas, 'Respostas');
  cartao(s, 2.8, 1.35, 2.15, d.survAdesao + '%', 'Adesão');
  cartao(s, 5.1, 1.35, 2.15, d.survMedia ? d.survMedia.toFixed(1) : '—', 'Média geral',
    d.survMedia >= 4 ? PPT.verde : d.survMedia >= 3 ? PPT.ambar : PPT.vermelho);
  cartao(s, 7.4, 1.35, 2.1, d.survSatisf + '%', 'Satisfação');
  if (d.survStats.length) {
    s.addChart(p.ChartType.bar, [{
      name: 'Média',
      labels: d.survStats.map(x => x.label),
      values: d.survStats.map(x => +x.avg.toFixed(1)),
    }], { x: 0.5, y: 2.7, w: 9, h: 2.2, barDir: 'col', chartColors: [PPT.azul],
          showValue: true, dataLabelFontSize: 10, valAxisMaxVal: 5, valAxisMinVal: 0,
          valAxisMajorUnit: 1, valAxisLabelFormatCode: '0',
          catAxisLabelFontSize: 9, valAxisLabelFontSize: 9, showLegend: false });
  } else {
    // respostas de uma versão anterior da pesquisa não entram nas médias
    s.addText(d.survRespostas
        ? 'As respostas do período são de uma versão anterior da pesquisa — médias não comparáveis.'
        : 'Nenhuma resposta registrada no período.',
      { x: 0.5, y: 3.1, w: 9, h: 0.4, fontSize: 13, color: PPT.cinza, align: 'center' });
  }

  /* --- 6. Porta-vozes --- */
  s = p.addSlide(); s.background = { color: PPT.claro };
  titulo(s, 'Porta-vozes', 'Representantes eleitos pela operação');
  if (d.eleitos.length) {
    const linhas = [[
      { text: 'Nome', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' } } },
      { text: 'Turno', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' } } },
      { text: 'Setor', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' } } },
      { text: 'CD', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' } } },
      { text: 'Votos', options: { bold: true, color: PPT.navy, fill: { color: 'E8F0FC' }, align: 'center' } },
    ], ...d.eleitos.map(w => [
      { text: w.name, options: { bold: true } }, { text: w.shift },
      { text: w.sector || '—' }, { text: w.cd },
      { text: String(w.votes), options: { align: 'center', bold: true, color: PPT.azul } },
    ])];
    s.addTable(linhas, { x: 0.5, y: 1.4, w: 9, fontSize: 12, border: { pt: 0.5, color: 'E2E8F0' },
      rowH: 0.42, valign: 'middle' });
  } else {
    s.addText('Nenhuma eleição encerrada até o momento.',
      { x: 0.5, y: 2.6, w: 9, h: 0.4, fontSize: 13, color: PPT.cinza, align: 'center' });
  }

  /* --- 7. Fecho --- */
  s = p.addSlide(); capaFundo(s);
  s.addText('Sua voz muda a operação', { x: 0.7, y: 2.1, w: 8.6, h: 0.8,
    fontSize: 32, bold: true, color: PPT.branco });
  s.addText('Voz da Operação · Lactalis Brasil — Logística',
    { x: 0.7, y: 2.95, w: 8.6, h: 0.4, fontSize: 14, color: 'A8BDD2' });

  const nome = 'indicadores-voz-da-operacao-' + new Date().toISOString().slice(0, 10) + '.pptx';
  await p.writeFile({ fileName: nome });
}

async function gerarIndicadores(formato) {
  const d = coletarIndicadores();
  if (!d.total && !d.survRespostas && !d.eleitos.length) {
    toast('Nenhum dado no período escolhido.', 'orange'); return;
  }
  const st = $('ind-status');
  try {
    if (formato === 'pdf') {
      closeModal('modal-indic');
      gerarIndicadoresPDF(d);
    } else {
      st.textContent = 'Montando a apresentação...';
      st.className = 'field-hint';
      await gerarIndicadoresPPTX(d);
      st.textContent = 'Apresentação baixada.';
      st.className = 'field-hint ok';
      setTimeout(() => closeModal('modal-indic'), 900);
      toast('PowerPoint gerado!', 'green');
    }
  } catch (e) {
    st.textContent = e.message;
    st.className = 'field-hint err';
    toast(e.message, 'red');
  }
}

/* ══════════ BACKUP ══════════ */
async function exportBackup() {
  const json = await DB.exportJSON();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([json], { type: 'application/json' }));
  a.download = 'voz-operacao-backup-' + new Date().toISOString().slice(0, 10) + '.json';
  a.click();
  toast('Backup baixado!', 'green');
}
function importBackup(ev) {
  if (DB.online) { toast('A restauração só está disponível no modo offline.', 'orange'); ev.target.value=''; return; }
  const f = ev.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = async () => {
    try {
      await DB.importJSON(r.result);
      await loadAll();
      S.draftLogThemes = null; S.draftSurvThemes = null;
      renderHome(); if (S.user) { buildDashTabs(); renderDash(); }
      toast('Backup restaurado com sucesso!', 'green');
    } catch (e) { toast('Arquivo inválido.', 'red'); }
  };
  r.readAsText(f);
  ev.target.value = '';
}
function resetAll() {
  if (DB.online) { toast('No modo online, zere o banco reexecutando os scripts SQL no Supabase.', 'orange'); return; }
  confirmAction('Zerar sistema', 'TODOS os dados serão apagados e o sistema volta ao estado inicial. Faça um backup antes se precisar. Esta ação não pode ser desfeita.', async () => {
    await DB.reset();
    await loadAll();
    S.user = null; S.draftLogThemes = null; S.draftSurvThemes = null;
    doLogout();
    toast('Sistema zerado.', 'orange');
  });
}

/* ══════════ DEEP LINK (QR CODE) ══════════ */
function applyDeepLink() {
  const p = new URLSearchParams(location.search);
  const cd = p.get('cd'), acao = p.get('acao'), setor = p.get('setor');
  if (cd) {
    const match = CDS.find(c => c.toLowerCase().replace(/\s|cd/gi, '') === cd.toLowerCase().replace(/\s|cd/gi, ''));
    if (match) { S.cd = match; S.pontosCd = match; }
  }
  if (setor) S.qrSector = setor;
  if (acao && ['ponto', 'pesquisa', 'voto'].includes(acao)) {
    goPage('registrar');
    setTimeout(() => startCanal(acao), 80);
    return true;
  }
  return false;
}

/* ══════════ INIT ══════════ */
function paintConnLabel() {
  const el = $('nav-cd-label');
  if (!el) return;
  if (S.conn.error) {
    el.innerHTML = '<span style="color:#ffb4b4"> sem conexão com o banco</span>';
  } else if (!S.conn.online) {
    el.innerHTML = '<span style="color:#ffd08a">● Modo local</span> <span style="opacity:.6">· ' + esc(S.cd) + '</span>';
  } else {
    el.innerHTML = '<span style="color:#8fe3b0">● Online</span> <span style="opacity:.6">· ' + esc(S.cd) + '</span>';
  }
}
function showConnectionState(online, err) {
  S.conn.online = online; S.conn.error = err || null;
  paintConnLabel();
  if (err) toast('Não foi possível conectar ao banco: ' + err, 'red');
}

(async function init() {
  let online = false, err = null;
  try {
    const r = await DB.ready();
    online = r.online;
  } catch (e) { err = e.message; }

  // Sessão de gestor ainda válida? Restaura direto no painel.
  if (online && DB.profile) {
    S.user = DB.profile;
    S.dashCd = (S.user.cd === REGIONAL || S.user.cd === 'TODOS') ? REGIONAL : S.user.cd;
    S.pontosCd = S.dashCd;
  }

  // offline o custo é zero (localStorage), então só enxuga quando há rede
  try { await loadAll({ completo: !!S.user || !DB.online }); }
  catch (e) { err = err || e.message; }

  if (S.user) {
    $('gestor-login').classList.add('hidden');
    $('gestor-dash').classList.remove('hidden');
    $('nav-user').classList.remove('hidden');
    $('nav-user-av').textContent = initials(S.user.name);
    $('nav-user-nm').textContent = S.user.name.split(' ')[0];
    $('nav-user-rl').textContent = ROLE_LABEL[S.user.role];
    $('dash-user-info').textContent = `${S.user.name} · ${ROLE_LABEL[S.user.role]} · ${S.user.cd}`;
    buildDashTabs(); renderDash();
  }

  S.conn.online = online; S.conn.error = err || null;
  applyNavAccess();
  const jumped = applyDeepLink();
  if (!jumped) renderHome();
  showConnectionState(online, err);
  refreshBanner();
  setInterval(refreshBanner, 20000);
})();
