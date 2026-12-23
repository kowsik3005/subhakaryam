-- Checks for 20261225000100_tracking_updates.sql. Run on a throwaway database; everything is rolled back.
begin;
create function pg_temp.ok(c boolean, what text) returns void language plpgsql as $$ begin if c is not true then raise exception 'FAILED: %', what; end if; raise notice 'ok: %', what; end $$;
create function pg_temp.kinds() returns text language sql as $$ select coalesce(string_agg(x, ' ' order by x), '') from (select kind || ':' || coalesce(info ->> 'who', info ->> 'name', info ->> 'fn', '') as x from public.booking_updates) q $$;
create function pg_temp.st(n int, s text) returns void language sql as $$ update public.bookings set items = jsonb_set(items, array[n::text, 'vstatus'], to_jsonb(s)) $$;
delete from bookings;
insert into team_members (email, role) values ('own@t', 'owner') on conflict do nothing;
insert into halls (id, name) values ('00000000-0000-0000-0000-00000000aaa1', 'Big Hall');
insert into vendors (id, name, phone) values ('00000000-0000-0000-0000-00000000bbb1', 'Decor A', '999'), ('00000000-0000-0000-0000-00000000bbb2', 'Photo B', '888');
insert into bookings (id, code, event_date, is_draft, track_token, functions, items, tasks) values ('00000000-0000-0000-0000-00000000ccc1', 'U1', '2027-03-10', true, repeat('e', 32),
 '[{"name":"Haldi","date":"2027-03-09","time":"09:00"}]',
 '[{"name":"Drapes","fn":"Haldi","cat":"Decoration","vendorId":"00000000-0000-0000-0000-00000000bbb1","vstatus":"asked","cost":4321},{"name":"Swing","fn":"Haldi","cat":"Decoration","vendorId":"00000000-0000-0000-0000-00000000bbb1","vstatus":"asked"},
   {"name":"Hall","fn":"Haldi","cat":"Hall","hallId":"00000000-0000-0000-0000-00000000aaa1","vendorId":"","vstatus":"confirmed"},{"name":"Meals","fn":"Haldi","cat":"Food","vendorId":"self","vstatus":"self"}]',
 '[{"title":"Menu","done":false,"customer":true},{"title":"HAGGLE","done":false,"customer":false}]');
select pg_temp.ok(pg_temp.kinds() = '', 'a draft quote notes nothing');
update bookings set is_draft = false;
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall', 'confirming the event notes only what is already arranged');
select pg_temp.st(0, 'confirmed');
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall', 'a vendor counts only when all their services there are confirmed');
select pg_temp.st(1, 'confirmed');
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall ready:Decor A', 'vendor confirmed');
update booking_updates set at = now() - interval '3 days';
select pg_temp.st(1, 'advance'); update bookings set items = jsonb_set(items, '{0,name}', '"Yellow drapes"');
select pg_temp.ok((select at < now() - interval '2 days' and info ->> 'name' = 'Swing, Yellow drapes' from booking_updates where info ->> 'who' = 'Decor A'), 'paying or renaming does not announce it again');
select pg_temp.st(0, 'asked');
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall', 'undone confirmation leaves the list');
update bookings set tasks = '[{"title":"Menu","done":true,"customer":true},{"title":"HAGGLE","done":true,"customer":false}]';
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall task:Menu', 'client task shown, internal task not');
update bookings set tasks = '[{"title":"Menu","done":false,"customer":true}]';
update bookings set items = items || '[{"name":"Band","fn":"Haldi","cat":"Music","vendorId":"","vstatus":"unassigned"}]';
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall', 'task unticked; planning before the agreement is not announced');
update bookings set agreement = '{"sentAt":"2026-12-20T05:00:00.000Z","signedAt":"2026-12-21"}';
update bookings set items = items || '[{"name":"DJ","fn":"Haldi","cat":"Music","vendorId":"","vstatus":"unassigned"}]';
select pg_temp.ok(pg_temp.kinds() like '%added:DJ%', 'service added after the agreement');
update bookings set items = items - 5;
select pg_temp.ok(pg_temp.kinds() = 'ready:Big Hall', 'added then removed leaves nothing');
update bookings set items = items - 4;
select pg_temp.ok(pg_temp.kinds() like '%removed:Band%', 'agreed service removed');
update bookings set functions = '[{"name":"Haldi","date":"2027-03-09","time":"10:30"},{"name":"Sangeet","date":"","time":""}]', event_date = '2027-03-11', venue = 'Garden';
select pg_temp.ok(pg_temp.kinds() like '%date:%' and pg_temp.kinds() like '%fn:Haldi%' and pg_temp.kinds() like '%fn_added:Sangeet%' and pg_temp.kinds() like '%place:Garden%', 'date, time, new function and place');
update bookings set runsheet = '[{"time":"06:00","what":"Decor","who":"KIRAN"}]'; update bookings set runsheet = runsheet || '[{"time":"07:00","what":"Pooja","who":""}]';
select pg_temp.ok(pg_temp.kinds() like '%plan:%' and pg_temp.kinds() not like '%plan_changed%', 'day plan typed in one sitting is one update');
insert into payments (booking_id, receipt_no, amount, kind, paid_on, created_at) values ('00000000-0000-0000-0000-00000000ccc1', 'UR1', 5000, 'advance', '2026-12-10', '2026-12-22T05:00:00Z'), ('00000000-0000-0000-0000-00000000ccc1', 'UR2', 700, 'refund', current_date, now());
update bookings set event_done = true;

create temp table v as select get_tracking(repeat('e', 32)) as j;
select pg_temp.ok((select j ->> 'status' = 'ok' and j::text not like '%4321%' and j::text not like '%HAGGLE%' and j::text not like '%KIRAN%' and j::text not like '%"999"%' from v), 'nothing private is sent');
select pg_temp.ok((select bool_and(a >= b) from (select (u ->> 'at')::timestamptz as a, lead((u ->> 'at')::timestamptz) over (order by o) as b from v, jsonb_array_elements(j -> 'updates') with ordinality x(u, o)) q where b is not null), 'newest first');
select pg_temp.ok((select string_agg(u ->> 'kind', ' ' order by u ->> 'kind') from v, jsonb_array_elements(j -> 'updates') u) = 'agreed booked date done fn fn_added payment place plan ready refund removed signed', 'payments and agreement are read live');
select pg_temp.ok((select (u ->> 'at')::date = '2026-12-10' from v, jsonb_array_elements(j -> 'updates') u where u ->> 'kind' = 'payment'), 'a payment entered late shows on its own date');
delete from payments where receipt_no = 'UR1';
select pg_temp.ok(get_tracking(repeat('e', 32)) ->> 'updates' not like '%"payment"%', 'a deleted payment leaves the list');

-- As the team, through the same rules the desk uses; and a broken record must still save.
set local role authenticated; select set_config('request.jwt.claims', '{"email":"own@t"}', true);
update bookings set event_done = false, items = jsonb_set(jsonb_set(items, '{0,vstatus}', '"confirmed"'), '{1,vstatus}', '"confirmed"');
do $$ begin perform 1 from public.booking_updates; raise exception 'FAILED: team can read the raw table'; exception when insufficient_privilege then raise notice 'ok: refused, raw table'; end $$;
reset role;
select pg_temp.ok(pg_temp.kinds() like '%ready:Decor A%' and pg_temp.kinds() not like '%done:%', 'a save from the desk is noted');
update bookings set tasks = '{"broken":1}', guests = 42;
select pg_temp.ok((select guests = 42 from bookings), 'a broken record still saves');
rollback;
