-- ============================================================
-- 18 - Desempate pela gestao
--
-- Antes: no empate, o vencedor do turno saia pela ordem que o
-- banco devolvesse. Ninguem era avisado de que houve empate.
-- Agora: o empate interrompe o encerramento. A gestao escolhe,
-- justifica, e a escolha fica gravada junto do eleito.
--
-- Rode este bloco inteiro de uma vez no SQL Editor do Supabase.
-- ============================================================

-- ------------------------------------------------------------
-- 1) Leitura: quais turnos estao empatados nesta eleicao
--    Devolve [] quando nao ha empate.
-- ------------------------------------------------------------
create or replace function election_ties(p_election uuid)
returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_out jsonb;
begin
  if not is_staff() then raise exception 'SEM_PERMISSAO'; end if;

  select coalesce(jsonb_agg(
           jsonb_build_object('shift', m.shift, 'votes', m.top, 'candidates', x.cands)
           order by m.shift), '[]'::jsonb)
    into v_out
  from (
    select c.shift, max(coalesce(t.votes, 0)) as top
      from candidates c
      left join v_vote_tally t
             on t.candidate_id = c.id and t.election_id = c.election_id
     where c.election_id = p_election
     group by c.shift
  ) m
  join lateral (
    select jsonb_agg(jsonb_build_object(
             'id', c.id, 'name', c.name, 'sector', c.sector) order by c.name) as cands
      from candidates c
      left join v_vote_tally t
             on t.candidate_id = c.id and t.election_id = c.election_id
     where c.election_id = p_election
       and c.shift = m.shift
       and coalesce(t.votes, 0) = m.top
  ) x on true
  where m.top > 0
    and jsonb_array_length(x.cands) > 1;

  return v_out;
end $$;

-- ------------------------------------------------------------
-- 2) Encerrar a eleicao, agora com desempate
--
--    p_tiebreaks: { "1o Turno": { "candidate": "<uuid>",
--                                 "reason": "..." }, ... }
--
--    Sem a decisao de um turno empatado, a funcao recusa com
--    EMPATE_PENDENTE e nada e encerrado.
-- ------------------------------------------------------------
drop function if exists close_election(uuid);

create or replace function close_election(
  p_election  uuid,
  p_tiebreaks jsonb default '{}'::jsonb
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  v_winners jsonb := '[]'::jsonb;
  v_total   int;
  v_by      text;
  v_pick    uuid;
  v_reason  text;
  v_n       int;
  v_cand    candidates%rowtype;
  r         record;
begin
  -- Encerrar define porta-vozes: so o administrador.
  if not is_admin() then raise exception 'SEM_PERMISSAO'; end if;

  if not exists (select 1 from elections
                  where id = p_election and status = 'open') then
    raise exception 'ELEICAO_NAO_ABERTA';
  end if;

  select name into v_by from profiles where id = auth.uid();

  select count(*)::int into v_total
    from votes where election_id = p_election and status = 'valid';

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

      if v_pick is null then
        raise exception 'EMPATE_PENDENTE:%', r.shift;
      end if;
      if length(v_reason) < 10 then
        raise exception 'MOTIVO_CURTO:%', r.shift;
      end if;
      -- O escolhido precisa ser um dos empatados no topo.
      if not exists (
        select 1 from candidates c
        left join v_vote_tally t
               on t.candidate_id = c.id and t.election_id = c.election_id
         where c.id = v_pick
           and c.election_id = p_election
           and c.shift = r.shift
           and coalesce(t.votes, 0) = r.top
      ) then
        raise exception 'DESEMPATE_INVALIDO:%', r.shift;
      end if;
    else
      select c.id into v_pick
        from candidates c
        left join v_vote_tally t
               on t.candidate_id = c.id and t.election_id = c.election_id
       where c.election_id = p_election
         and c.shift = r.shift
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
                              'reason', v_reason,
                              'tied', v_n,
                              'at', to_char(now(), 'YYYY-MM-DD"T"HH24:MI:SSOF')))
         else '{}'::jsonb end);
  end loop;

  update elections
     set status = 'closed', closed_at = now(),
         winners = v_winners, total_votes = v_total
   where id = p_election;

  return v_winners;
end $$;

-- ------------------------------------------------------------
-- 3) Permissoes
-- ------------------------------------------------------------
grant execute on function election_ties(uuid)             to authenticated;
grant execute on function close_election(uuid, jsonb)     to authenticated;
revoke execute on function election_ties(uuid)            from anon;
revoke execute on function close_election(uuid, jsonb)    from anon;

comment on function election_ties(uuid) is
  'Turnos em que o primeiro lugar esta empatado. [] quando nao ha empate.';
comment on function close_election(uuid, jsonb) is
  'Encerra e apura. Turno empatado exige decisao da gestao com motivo, gravada em winners[].tie_break.';
