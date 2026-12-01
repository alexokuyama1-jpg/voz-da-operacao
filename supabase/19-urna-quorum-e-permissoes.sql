-- ============================================================
-- 19 - Urna secreta, quorum, segundo dado no voto e permissoes
--
-- Quatro correcoes numa coisa so. Rode o bloco inteiro de uma
-- vez no SQL Editor do Supabase.
--
-- 1) A urna passa a ser secreta de verdade. Hoje matricula,
--    nome e candidato moram na mesma linha: quem abre o banco
--    ve em quem cada um votou. Agora quem votou fica numa
--    tabela e a cedula em outra, e ao ENCERRAR a eleicao o elo
--    entre as duas e apagado. Durante a eleicao o elo existe
--    (e o que permite cancelar o voto de uma pessoa); depois
--    nem o administrador do banco reconstroi.
--
-- 2) Quorum. A eleicao guarda o minimo de participacao
--    (padrao 50%). Encerrar abaixo disso exige confirmacao
--    explicita e fica marcado no historico.
--
-- 3) Votar passa a pedir a data de admissao alem da matricula.
--    A matricula esta no cracha; a data de admissao nao.
--    Quem nao tiver data cadastrada continua votando so com a
--    matricula, para ninguem ficar de fora.
--
-- 4) Permissoes. Os "revoke from anon" espalhados pelos
--    scripts nunca valeram: o Postgres concede execute a
--    PUBLIC por padrao. Agora revoga de PUBLIC e concede
--    nominalmente.
-- ============================================================


-- ════════════════════════════════════════════════════════════
-- BLOCO 1 - Estrutura: participacao separada da cedula
-- ════════════════════════════════════════════════════════════
create table if not exists vote_participation (
  id               uuid primary key default gen_random_uuid(),
  election_id      uuid not null references elections(id) on delete cascade,
  cd               text not null,
  voter_matricula  text not null,
  voter_name       text not null,
  voter_shift      text not null default '',
  status           text not null default 'valid'
                   check (status in ('valid','cancelled')),
  cancelled_at     timestamptz,
  cancelled_by     text,
  cancel_reason    text,
  created_at       timestamptz not null default now()
);

create unique index if not exists vote_part_um_valido_por_eleitor
  on vote_participation (election_id, voter_matricula) where status = 'valid';
create index if not exists vote_part_eleicao on vote_participation (election_id, status);

alter table vote_participation enable row level security;

-- A cedula ganha o elo temporario e perde a obrigatoriedade
-- das colunas de eleitor, que serao apagadas no encerramento.
alter table votes add column if not exists participation_id uuid
  references vote_participation(id) on delete set null;
alter table votes alter column voter_matricula drop not null;
alter table votes alter column voter_name     drop not null;
alter table votes alter column voter_shift    drop not null;

-- O bloqueio de voto duplo migra para a participacao.
drop index if exists votes_one_valid_per_voter;

-- Migra o que ja existe, sem perder nada.
insert into vote_participation
  (election_id, cd, voter_matricula, voter_name, voter_shift,
   status, cancelled_at, cancelled_by, cancel_reason, created_at)
select v.election_id, v.cd, v.voter_matricula, coalesce(v.voter_name,''),
       coalesce(v.voter_shift,''),
       case when v.status = 'cancelled' then 'cancelled' else 'valid' end,
       v.cancelled_at, v.cancelled_by, v.cancel_reason, v.created_at
  from votes v
 where v.voter_matricula is not null
   and not exists (
     select 1 from vote_participation p
      where p.election_id = v.election_id
        and p.voter_matricula = v.voter_matricula);

update votes v
   set participation_id = p.id
  from vote_participation p
 where v.participation_id is null
   and v.voter_matricula is not null
   and p.election_id = v.election_id
   and p.voter_matricula = v.voter_matricula;

-- Eleicoes ja encerradas: o elo some agora.
update votes v
   set participation_id = null, voter_matricula = null,
       voter_name = null, voter_shift = null
  from elections e
 where e.id = v.election_id and e.status = 'closed';


-- ════════════════════════════════════════════════════════════
-- BLOCO 2 - Quorum na eleicao
-- ════════════════════════════════════════════════════════════
alter table elections
  add column if not exists quorum_pct  int  not null default 50,
  add column if not exists turnout_pct int,
  add column if not exists aptos       int,
  add column if not exists quorum_ok   boolean;


-- ════════════════════════════════════════════════════════════
-- BLOCO 3 - Views: a participacao agora vem da tabela propria
-- ════════════════════════════════════════════════════════════
drop view if exists v_vote_participation;
create view v_vote_participation as
  select id, election_id, cd, voter_matricula, voter_name, voter_shift,
         status, created_at, cancelled_at, cancelled_by, cancel_reason
    from vote_participation;

comment on view v_vote_participation is
  'Quem votou. Nao tem e nunca tera coluna de candidato.';


-- ════════════════════════════════════════════════════════════
-- BLOCO 4 - Votar: matricula + data de admissao
-- ════════════════════════════════════════════════════════════
drop function if exists cast_vote(text, uuid);

create or replace function cast_vote(
  p_matricula text,
  p_candidate uuid,
  p_admissao  date default null
) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_emp  employees%rowtype;
  v_cand candidates%rowtype;
  v_el   elections%rowtype;
  v_part uuid;
  v_id   uuid;
begin
  select * into v_emp from employees
   where matricula = trim(p_matricula) and active limit 1;
  if not found then raise exception 'MATRICULA_INVALIDA'; end if;

  -- A matricula esta no cracha. A data de admissao, nao.
  -- Quem nao tem data cadastrada entra so com a matricula.
  if v_emp.admission_date is not null then
    if p_admissao is null then raise exception 'ADMISSAO_OBRIGATORIA'; end if;
    if p_admissao <> v_emp.admission_date then raise exception 'ADMISSAO_NAO_CONFERE'; end if;
  end if;

  select * into v_cand from candidates where id = p_candidate limit 1;
  if not found then raise exception 'CANDIDATO_INVALIDO'; end if;

  select * into v_el from elections where id = v_cand.election_id limit 1;
  if not found or v_el.status <> 'open' then raise exception 'ELEICAO_FECHADA'; end if;
  if v_el.cd <> v_emp.cd then raise exception 'ELEICAO_DE_OUTRO_CD'; end if;

  if exists (select 1 from vote_participation
              where election_id = v_el.id
                and voter_matricula = v_emp.matricula
                and status = 'valid') then
    raise exception 'JA_VOTOU';
  end if;

  insert into vote_participation
    (election_id, cd, voter_matricula, voter_name, voter_shift)
  values (v_el.id, v_emp.cd, v_emp.matricula, v_emp.name, v_emp.shift)
  returning id into v_part;

  insert into votes (election_id, cd, candidate_id, status, participation_id)
  values (v_el.id, v_emp.cd, v_cand.id, 'valid', v_part)
  returning id into v_id;

  return v_id;
end $$;


-- ════════════════════════════════════════════════════════════
-- BLOCO 5 - Ja votou? agora pela participacao
-- ════════════════════════════════════════════════════════════
create or replace function has_voted(p_election uuid, p_matricula text)
returns boolean
language sql security definer set search_path = public stable as $$
  select exists (select 1 from vote_participation
                  where election_id = p_election
                    and voter_matricula = trim(p_matricula)
                    and status = 'valid');
$$;


-- ════════════════════════════════════════════════════════════
-- BLOCO 6 - Cancelar voto: anula a participacao e a cedula
-- ════════════════════════════════════════════════════════════
drop function if exists cancel_vote(uuid, text);

create or replace function cancel_vote(p_participation uuid, p_reason text)
returns void
language plpgsql security definer set search_path = public as $$
declare
  v_p  vote_participation%rowtype;
  v_by text;
begin
  if not is_admin() then raise exception 'SEM_PERMISSAO'; end if;

  select * into v_p from vote_participation where id = p_participation limit 1;
  if not found then raise exception 'VOTO_NAO_ENCONTRADO'; end if;
  if v_p.status <> 'valid' then raise exception 'VOTO_NAO_VALIDO'; end if;

  if not exists (select 1 from elections
                  where id = v_p.election_id and status = 'open') then
    raise exception 'ELEICAO_FECHADA';
  end if;

  if exists (select 1 from vote_participation
              where election_id = v_p.election_id
                and voter_matricula = v_p.voter_matricula
                and status = 'cancelled') then
    raise exception 'JA_CANCELOU_UMA_VEZ';
  end if;

  if length(trim(coalesce(p_reason,''))) < 10 then
    raise exception 'MOTIVO_CURTO';
  end if;

  select name into v_by from profiles where id = auth.uid();

  update vote_participation
     set status = 'cancelled', cancelled_at = now(),
         cancelled_by = coalesce(v_by,'Administrador'),
         cancel_reason = trim(p_reason)
   where id = p_participation;

  update votes
     set status = 'cancelled', cancelled_at = now(),
         cancelled_by = coalesce(v_by,'Administrador'),
         cancel_reason = trim(p_reason)
   where participation_id = p_participation and status = 'valid';
end $$;


-- ════════════════════════════════════════════════════════════
-- BLOCO 7 - Encerrar: desempate + quorum + apagar o elo
-- ════════════════════════════════════════════════════════════
drop function if exists close_election(uuid, jsonb);

create or replace function close_election(
  p_election    uuid,
  p_tiebreaks   jsonb   default '{}'::jsonb,
  p_sem_quorum  boolean default false
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_winners jsonb := '[]'::jsonb;
  v_total   int;
  v_aptos   int;
  v_adesao  int;
  v_el      elections%rowtype;
  v_by      text;
  v_pick    uuid;
  v_reason  text;
  v_n       int;
  v_cand    candidates%rowtype;
  r         record;
begin
  if not is_admin() then raise exception 'SEM_PERMISSAO'; end if;

  select * into v_el from elections where id = p_election and status = 'open';
  if not found then raise exception 'ELEICAO_NAO_ABERTA'; end if;

  select name into v_by from profiles where id = auth.uid();

  select count(*)::int into v_total
    from vote_participation
   where election_id = p_election and status = 'valid';

  select count(*)::int into v_aptos
    from employees where cd = v_el.cd and active;

  v_adesao := case when v_aptos > 0
                   then round(v_total::numeric * 100 / v_aptos)::int
                   else 0 end;

  -- Quorum nao trava de vez: exige que a gestao assuma a decisao.
  if v_adesao < coalesce(v_el.quorum_pct, 50) and not p_sem_quorum then
    raise exception 'SEM_QUORUM:%:%', v_adesao, coalesce(v_el.quorum_pct, 50);
  end if;

  for r in
    select c.shift, max(coalesce(t.votes, 0)) as top
      from candidates c
      left join v_vote_tally t
             on t.candidate_id = c.id and t.election_id = c.election_id
     where c.election_id = p_election
     group by c.shift
    having max(coalesce(t.votes, 0)) > 0
     order by c.shift
  loop
    select count(*)::int into v_n
      from candidates c
      left join v_vote_tally t
             on t.candidate_id = c.id and t.election_id = c.election_id
     where c.election_id = p_election
       and c.shift = r.shift
       and coalesce(t.votes, 0) = r.top;

    if v_n > 1 then
      v_pick   := nullif(p_tiebreaks -> r.shift ->> 'candidate', '')::uuid;
      v_reason := trim(coalesce(p_tiebreaks -> r.shift ->> 'reason', ''));
      if v_pick is null then raise exception 'EMPATE_PENDENTE:%', r.shift; end if;
      if length(v_reason) < 10 then raise exception 'MOTIVO_CURTO:%', r.shift; end if;
      if not exists (
        select 1 from candidates c
        left join v_vote_tally t
               on t.candidate_id = c.id and t.election_id = c.election_id
         where c.id = v_pick and c.election_id = p_election
           and c.shift = r.shift and coalesce(t.votes, 0) = r.top
      ) then
        raise exception 'DESEMPATE_INVALIDO:%', r.shift;
      end if;
    else
      select c.id into v_pick
        from candidates c
        left join v_vote_tally t
               on t.candidate_id = c.id and t.election_id = c.election_id
       where c.election_id = p_election and c.shift = r.shift
         and coalesce(t.votes, 0) = r.top
       limit 1;
      v_reason := null;
    end if;

    select * into v_cand from candidates where id = v_pick;

    v_winners := v_winners || jsonb_build_array(
      jsonb_build_object(
        'id', v_cand.id, 'name', v_cand.name, 'shift', v_cand.shift,
        'sector', v_cand.sector, 'votes', r.top)
      || case when v_n > 1 then jsonb_build_object('tie_break',
           jsonb_build_object('by', coalesce(v_by, 'Administrador'),
                              'reason', v_reason, 'tied', v_n,
                              'at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF')))
         else '{}'::jsonb end);
  end loop;

  update elections
     set status = 'closed', closed_at = now(),
         winners = v_winners, total_votes = v_total,
         aptos = v_aptos, turnout_pct = v_adesao,
         quorum_ok = (v_adesao >= coalesce(quorum_pct, 50))
   where id = p_election;

  -- O PONTO DA COISA: a partir daqui ninguem reconstroi o voto.
  update votes
     set participation_id = null, voter_matricula = null,
         voter_name = null, voter_shift = null
   where election_id = p_election;

  return v_winners;
end $$;


-- ════════════════════════════════════════════════════════════
-- BLOCO 8 - Politicas da nova tabela
-- Ninguem le vote_participation direto; a leitura e pela view.
-- ════════════════════════════════════════════════════════════
revoke all on vote_participation from anon, authenticated;
grant select on v_vote_participation to authenticated;


-- ════════════════════════════════════════════════════════════
-- BLOCO 8B - A consulta da matricula diz se existe data de
-- admissao cadastrada, mas nunca devolve a data em si: se
-- devolvesse, o segundo dado nao valeria de nada.
-- ════════════════════════════════════════════════════════════
drop function if exists lookup_employee(text, text);

create or replace function lookup_employee(p_matricula text, p_cd text default null)
returns table (matricula text, name text, cd text, shift text,
               sector text, job_title text, tem_admissao boolean)
language sql stable security definer set search_path = public as $$
  select e.matricula, e.name, e.cd, e.shift, e.sector, e.job_title,
         (e.admission_date is not null)
  from employees e
  where e.matricula = trim(p_matricula)
    and e.active
    and (p_cd is null or e.cd = p_cd or e.cd = 'Regional')
  limit 1
$$;


-- ════════════════════════════════════════════════════════════
-- BLOCO 9 - Permissoes de verdade
-- Criar funcao concede execute a PUBLIC. Revogar de "anon" nao
-- desfaz isso: tem que revogar de PUBLIC e conceder nominalmente.
-- Este bloco fica por ultimo de proposito: toda funcao criada
-- acima volta a ter o grant implicito ate passar por aqui.
-- ════════════════════════════════════════════════════════════
do $$
declare f record;
begin
  for f in
    select p.oid::regprocedure as assinatura, p.proname
      from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'public' and p.prokind = 'f'
       -- Funcoes de extensao (pgcrypto, uuid-ossp) ficam de fora:
       -- gen_random_uuid() e usada como default de coluna e mexer
       -- no grant dela quebraria insert de quem nao e dono.
       and not exists (select 1 from pg_depend d
                        where d.objid = p.oid and d.deptype = 'e')
  loop
    execute format('revoke execute on function %s from public', f.assinatura);
    execute format('revoke execute on function %s from anon', f.assinatura);
    execute format('revoke execute on function %s from authenticated', f.assinatura);

    -- O colaborador anonimo so precisa destas:
    if f.proname in ('lookup_employee','register_occurrence','cast_vote',
                     'submit_survey','has_voted','has_participated','login_email') then
      execute format('grant execute on function %s to anon, authenticated', f.assinatura);
    else
      execute format('grant execute on function %s to authenticated', f.assinatura);
    end if;
  end loop;
end $$;

comment on table vote_participation is
  'Quem votou. A cedula fica em votes. O elo entre as duas e apagado ao encerrar a eleicao.';
