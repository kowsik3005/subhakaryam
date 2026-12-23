-- Checks for 20261224000100_chat_and_vendor_links.sql. Run on a throwaway database; everything is rolled back.
--   psql -v ON_ERROR_STOP=1 -f supabase/tests/chat.sql
begin;
create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function pg_temp.refused(q text, what text) returns void language plpgsql as $$
begin
  begin execute q; exception when insufficient_privilege then raise notice 'ok: refused, %', what; return; end;
  raise exception 'FAILED, was allowed: %', what;
end $$;
grant execute on all functions in schema pg_temp to public;

insert into team_members (email, role) values ('own@t', 'owner'), ('view@t', 'viewer') on conflict do nothing;
insert into halls (id, name) values ('00000000-0000-0000-0000-0000000000a1', 'Big Hall');
insert into vendors (id, name, phone) values ('00000000-0000-0000-0000-0000000000b1', 'Decor A', '999'), ('00000000-0000-0000-0000-0000000000b2', 'Photo B', '888'), ('00000000-0000-0000-0000-0000000000b3', 'Not on event', '777');
insert into bookings (id, code, event_type, event_date, guests, customer, venue, functions, items, track_token, internal_notes) values
 ('00000000-0000-0000-0000-0000000000c1', 'T1', 'Wedding', '2027-03-10', 500, '{"name":"Ravi","phone":"9111111111"}', 'Home',
  '[{"name":"Haldi","date":"2027-03-09","time":"09:00","guests":60},{"name":"Reception","date":"","time":"19:00"}]',
  '[{"name":"Haldi decor","cat":"Decoration","fn":"Haldi","qty":1,"rate":77777,"cost":8000,"vendorId":"00000000-0000-0000-0000-0000000000b1","vstatus":"asked","arrive":"07:00","desc":"Yellow"},
    {"name":"Stage","cat":"Decoration","fn":"Reception","qty":1,"rate":66666,"cost":40000,"vendorId":"00000000-0000-0000-0000-0000000000b1","vstatus":"advance"},
    {"name":"Hall","cat":"Hall","fn":"Reception","qty":1,"rate":1,"cost":55555,"hallId":"00000000-0000-0000-0000-0000000000a1","vendorId":"","vstatus":"confirmed"},
    {"name":"Photos","cat":"Photo","fn":"Whole event","qty":1,"rate":1,"cost":44444,"vendorId":"00000000-0000-0000-0000-0000000000b2","vstatus":"asked"}]',
  repeat('c', 32), 'SECRETNOTE');
insert into vendor_links (booking_id, vendor_id, token) values
 ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', repeat('a', 32)),
 ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b2', repeat('b', 32)),
 ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b3', repeat('d', 32));
insert into vendor_payments (booking_id, vendor_id, amount, kind) values ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b1', 10000, 'advance'), ('00000000-0000-0000-0000-0000000000c1', '00000000-0000-0000-0000-0000000000b2', 3333, 'advance');

-- The website's login: functions only.
set local role nandan_api;
select pg_temp.refused('select * from public.messages', 'website reading messages directly');
select pg_temp.refused('select * from public.vendor_links', 'website reading vendor links directly');
select pg_temp.refused('select * from public.link_owner(repeat(''a'',32))', 'website resolving links itself');
select pg_temp.ok(get_chat('x') ->> 'status' = 'invalid' and get_chat(null) ->> 'status' = 'invalid' and get_chat(repeat('z', 32)) ->> 'status' = 'invalid', 'wrong links open nothing');
select pg_temp.ok(send_chat(repeat('c', 32), ' Can we add a swing? ') #>> '{messages,0,text}' = 'Can we add a swing?', 'client writes');
select pg_temp.ok(send_chat(repeat('a', 32), 'VENDORMSG') -> 'messages' @> '[{"mine":true}]' and jsonb_array_length(get_chat(repeat('a', 32)) -> 'messages') = 1, 'vendor writes in their own chat');
select pg_temp.ok(get_chat(repeat('c', 32))::text not like '%VENDORMSG%' and get_chat(repeat('b', 32)) -> 'messages' = '[]', 'chats stay separate');
select pg_temp.ok(send_chat(repeat('c', 32), '   ') ->> 'status' = 'bad_message' and send_chat(repeat('c', 32), repeat('x', 1001)) ->> 'status' = 'bad_message', 'empty and very long messages refused');
select pg_temp.ok(get_job(repeat('c', 32)) ->> 'status' = 'invalid', 'the client link is not a job link');
select pg_temp.ok(get_job(repeat('d', 32)) ->> 'status' = 'invalid' and get_chat(repeat('d', 32)) ->> 'status' = 'invalid', 'a vendor who is not on the event sees nothing');
select pg_temp.ok(j ->> 'agreed' = '48000' and (j ->> 'paid')::numeric = 10000 and jsonb_array_length(j -> 'jobs') = 2, 'vendor sees their own work and money') from (select get_job(repeat('a', 32)) j) q;
select pg_temp.ok(j #>> '{jobs,0,place}' = 'Home' and j #>> '{jobs,0,time}' = '07:00' and j #>> '{jobs,0,days,0}' = '2027-03-09' and j #>> '{jobs,1,place}' = 'Big Hall' and j #>> '{jobs,1,days,0}' = '2027-03-10' and j #>> '{jobs,1,time}' = '19:00', 'date, time and place are right') from (select get_job(repeat('a', 32)) j) q;
select pg_temp.ok(get_job(repeat('b', 32)) #> '{jobs,0,days}' = '["2027-03-09", "2027-03-10"]', 'a whole-event vendor sees every day');
select pg_temp.ok(get_job(repeat('a', 32))::text !~ '77777|66666|55555|44444|3333|9111111111|Photo B|888|SECRETNOTE', 'no client prices, client phone, other vendors or notes');
select pg_temp.ok(respond_job(repeat('a', 32), 'maybe') ->> 'status' = 'bad_reply' and respond_job(repeat('c', 32), 'yes') ->> 'status' = 'invalid', 'bad answers refused');
select pg_temp.ok(respond_job(repeat('a', 32), 'yes') ->> 'reply' = 'yes' and respond_job(repeat('a', 32), 'yes') ->> 'reply' = 'yes', 'vendor says yes, twice');
reset role;
select pg_temp.ok((select string_agg(i ->> 'vstatus', ',' order by n) from bookings, jsonb_array_elements(items) with ordinality x(i, n) where code = 'T1') = 'confirmed,advance,confirmed,asked', 'only their waiting service became confirmed');
select pg_temp.ok((select count(*) from booking_notes where body like 'Decor A%') = 1, 'a double tap writes one note');
update bookings set event_date = '2027-03-12' where code = 'T1';
select pg_temp.ok((get_job(repeat('a', 32)) ->> 'changed')::boolean, 'moving the date asks them again');
select pg_temp.ok(respond_job(repeat('a', 32), 'no') ->> 'changed' = 'false', 'vendor says no');
select pg_temp.ok((select items #>> '{0,vstatus}' = 'asked' and items #>> '{1,vstatus}' = 'advance' from bookings where code = 'T1'), 'no puts it back to asked, paid stays paid');

-- Flooding.
do $$ begin for k in 1..19 loop perform send_chat(repeat('c', 32), 'm' || k); end loop; end $$;
select pg_temp.ok(send_chat(repeat('c', 32), 'one more') ->> 'status' = 'slow_down' and send_chat(repeat('b', 32), 'hi') ->> 'status' = 'ok', 'one chat is limited without blocking the others');

-- The desk.
set local role authenticated;
set local request.jwt.claims = '{"email":"stranger@t"}';
select pg_temp.ok((select count(*) from messages) = 0 and (select count(*) from vendor_links) = 0, 'a stranger with an account sees nothing');
set local request.jwt.claims = '{"email":"view@t"}';
select pg_temp.ok((select count(*) from messages) > 0, 'a viewer can read');
select pg_temp.refused($q$insert into messages (booking_id, side, body) values ('00000000-0000-0000-0000-0000000000c1', 'team', 'x')$q$, 'viewer writing');
set local request.jwt.claims = '{"email":"own@t"}';
insert into messages (booking_id, side, body, author) values ('00000000-0000-0000-0000-0000000000c1', 'team', 'Yes we can', 'Own');
select pg_temp.refused($q$insert into messages (booking_id, side, body) values ('00000000-0000-0000-0000-0000000000c1', 'guest', 'fake')$q$, 'team writing as the client');
select pg_temp.refused($q$update messages set body = 'changed'$q$, 'editing a message');
select pg_temp.refused($q$delete from messages$q$, 'deleting a message');
select pg_temp.refused($q$update vendor_links set reply = 'yes'$q$, 'team answering for a vendor');
select pg_temp.refused($q$select get_job(repeat('a', 32))$q$, 'desk calling the website functions');
update messages set read_at = now();
select pg_temp.ok((select count(*) from messages where side = 'team' and read_at is not null) = 0 and (select count(*) from messages where side = 'guest' and read_at is null) = 0, 'the desk marks only the client''s and vendors'' messages as read');
set local role anon;
select pg_temp.refused('select * from public.messages', 'public reading messages');
select pg_temp.refused($q$select public.get_chat(repeat('c', 32))$q$, 'public calling the functions directly');
reset role;
select pg_temp.ok(get_chat(repeat('c', 32)) -> 'messages' @> '[{"text":"Yes we can","mine":false,"seen":false}]' and get_chat(repeat('c', 32))::text not like '%Own%', 'client sees our reply without staff names');
select pg_temp.ok(get_chat(repeat('c', 32), true) -> 'messages' @> '[{"text":"Yes we can","seen":true}]', 'opening the chat marks it seen');
update bookings set status = 'finished' where code = 'T1';
select pg_temp.ok(get_chat(repeat('c', 32)) ->> 'status' = 'invalid' and get_job(repeat('a', 32)) ->> 'status' = 'invalid' and send_chat(repeat('a', 32), 'x') ->> 'status' = 'invalid', 'everything closes with the event');
rollback;
