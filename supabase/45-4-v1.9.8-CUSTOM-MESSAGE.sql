-- 45/4 v1.9.8 — عبارات تشجيع يكتبها العضو بنفسه
-- إضافة فقط: لا يحذف ولا يعدّل أي سجل قائم، ولا يغيّر الدوال الحالية (send_buddy_reaction / get_buddy_reactions).
-- العبارة تُرسل لنفس المستلمين الذين تحددهم send_buddy_reaction الحالية (نفس خصوصية الفريق).

alter table public.buddy_reactions add column if not exists message text;

alter table public.buddy_reactions drop constraint if exists buddy_reactions_message_len;
alter table public.buddy_reactions
  add constraint buddy_reactions_message_len
  check (message is null or char_length(message) between 1 and 120);

create or replace function public.send_buddy_message(p_text text)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_text text := btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g'));
  v_who  text;
begin
  if char_length(v_text) < 1 or char_length(v_text) > 120 then
    raise exception 'invalid_message';
  end if;
  -- نستخدم الدالة الحالية لتحديد المستلم/المستلمين والتحقق من الصلاحية كما هي
  v_who := public.send_buddy_reaction('kfu');
  update public.buddy_reactions
     set message = v_text
   where sender_id = auth.uid()
     and created_at = now()
     and message is null;
  return v_who;
end;
$$;

revoke all on function public.send_buddy_message(text) from public, anon;
grant execute on function public.send_buddy_message(text) to authenticated;

create or replace function public.get_buddy_reaction_messages(p_ids uuid[])
returns table (id uuid, message text)
language sql
stable
security definer
set search_path = public, auth
as $$
  select br.id, br.message
    from public.buddy_reactions br
   where br.id = any(p_ids)
     and br.message is not null
     and (br.receiver_id = auth.uid() or br.sender_id = auth.uid());
$$;

revoke all on function public.get_buddy_reaction_messages(uuid[]) from public, anon;
grant execute on function public.get_buddy_reaction_messages(uuid[]) to authenticated;

select '45/4 custom buddy messages installed' as result;

-- إرسال لعضو واحد (للأدمن فقط): عبارة جاهزة أو مكتوبة
create or replace function public.send_buddy_to(p_kind text, p_text text, p_receiver uuid)
returns text
language plpgsql
security definer
set search_path = public, auth
as $$
declare
  v_text text := nullif(btrim(regexp_replace(coalesce(p_text, ''), '\s+', ' ', 'g')), '');
  v_name text;
begin
  if not public.is_45_4_admin() then raise exception 'not_allowed'; end if;
  if p_kind not in ('kfu','fire','beatme','yourturn','beast4') then raise exception 'invalid_reaction'; end if;
  if v_text is not null and char_length(v_text) > 120 then raise exception 'invalid_message'; end if;
  select tm.display_name into v_name
    from auth.users u
    join public.team_members tm on tm.email = lower(u.email) and tm.is_active
   where u.id = p_receiver and u.id <> auth.uid();
  if v_name is null then raise exception 'receiver_not_found'; end if;
  insert into public.buddy_reactions(sender_id, receiver_id, kind, message)
  values (auth.uid(), p_receiver, p_kind, v_text);
  return v_name;
end;
$$;

revoke all on function public.send_buddy_to(text, text, uuid) from public, anon;
grant execute on function public.send_buddy_to(text, text, uuid) to authenticated;
