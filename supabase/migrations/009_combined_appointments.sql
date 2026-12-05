alter table bookings add column service_items jsonb not null default '[]'::jsonb;
alter table bookings add column request_fingerprint text;
alter table bookings add column notes text not null default '' check (char_length(notes) <= 500);
create unique index bookings_unique_token on bookings(token_hash);

create or replace function booking_json(p_id uuid) returns jsonb
language sql stable set search_path=public as $$
  select jsonb_build_object(
    'id',b.id,'code',b.code,'startsAt',b.starts_at,'endsAt',b.ends_at,
    'serviceId',b.service_id,'professionalId',b.professional_id,
    'serviceName',b.service_name,'professionalName',b.professional_name,
    'priceCents',b.price_cents,'durationMinutes',b.duration_minutes,'status',b.status,
    'customerName',c.name,'customerPhone',c.phone,'customerEmail',c.email,
    'services',case when b.service_items='[]'::jsonb then jsonb_build_array(jsonb_build_object(
      'id',b.service_id,'name',b.service_name,'priceCents',b.price_cents,'durationMinutes',b.duration_minutes
    )) else b.service_items end,
    'notes',b.notes)
  from bookings b join customers c on c.id=b.customer_id where b.id=p_id
$$;

create function list_service_slots(p_ids uuid[],p_professional_id uuid,p_date date,p_days int default 1)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  cfg jsonb; duration int; matched int; result jsonb; today date;
begin
  if coalesce(cardinality(p_ids),0) not between 1 and 8 or p_days not between 1 and 31 or p_date is null then
    raise exception 'VALIDATION';
  end if;
  select content into cfg from site_settings;
  if not coalesce((cfg->>'bookingEnabled')::boolean,false) then return '[]'::jsonb; end if;
  select sum(duration_minutes),count(*) into duration,matched from services where id=any(p_ids) and active;
  if matched<>cardinality(p_ids) then return '[]'::jsonb; end if;
  today := (now() at time zone 'America/Sao_Paulo')::date;
  with eligible as (
    select p.id,p.sort_order from professionals p
    where p.active and (p_professional_id is null or p.id=p_professional_id)
      and not exists (
        select from unnest(p_ids) as requested(id)
        where not exists(select from professional_services ps where ps.professional_id=p.id and ps.service_id=requested.id)
      )
  ), days as (
    select p_date + step as local_day from generate_series(0,p_days-1) step
    where p_date + step between today and today+coalesce((cfg->>'horizonDays')::int,60)
  ), availability as (
    select d.local_day,e.id,e.sort_order,t
    from days d join working_hours w on w.weekday=extract(dow from d.local_day)
    join eligible e on e.id=w.professional_id
    cross join lateral generate_series(0,1439,coalesce((cfg->>'stepMinutes')::int,10)) m
    cross join lateral (select ((d.local_day::timestamp+make_interval(mins=>m)) at time zone 'America/Sao_Paulo') t) times
    where m>=extract(epoch from w.opens)/60 and m+duration<=extract(epoch from w.closes)/60
      and t>=now()+make_interval(mins=>greatest(30,coalesce((cfg->>'leadMinutes')::int,30)))
      and can_fit(e.id,t,t+make_interval(mins=>duration))
  )
  select case when p_days=1 then coalesce((select jsonb_agg(jsonb_build_object(
    'startsAt',t,'endsAt',t+make_interval(mins=>duration),'professionalId',id
  ) order by t,sort_order,id) from (select distinct t,sort_order,id from availability) slots),'[]')
  else coalesce((select jsonb_agg(local_day order by local_day) from (select distinct local_day from availability) dates),'[]') end
  into result;
  return result;
end$$;

create or replace function list_slots(p_service_id uuid,p_professional_id uuid,p_date date)
returns jsonb language sql security definer set search_path=public as $$
  select list_service_slots(array[p_service_id],p_professional_id,p_date,1)
$$;

create or replace function create_booking_internal(p_input jsonb,p_token_hash text,p_admin boolean)
returns jsonb language plpgsql security definer set search_path=public as $$
declare
  ids uuid[]; svc services; pro professionals; st timestamptz; en timestamptz;
  cid uuid; bid uuid; cfg jsonb; duration int:=0; price int:=0; matched int:=0;
  saved_names text[]; items jsonb:='[]';
  fingerprint text:=encode(sha256(convert_to(p_input::text,'UTF8')),'hex'); previous_fingerprint text;
  note text:=coalesce(trim(p_input->>'notes'),'');
begin
  if coalesce(p_input->>'consent','')<>'true'
    or coalesce(length(trim(p_input#>>'{customer,name}')),0) not between 2 and 120
    or coalesce(p_input#>>'{customer,phone}','')!~'^[0-9]{10,15}$'
    or coalesce(p_token_hash,'')!~'^[0-9a-f]{64}$'
    or length(note)>500 then raise exception 'VALIDATION'; end if;

  perform pg_advisory_xact_lock(hashtextextended(p_token_hash,1));
  select id,request_fingerprint into bid,previous_fingerprint from bookings where token_hash=p_token_hash;
  if bid is not null then
    if previous_fingerprint is distinct from fingerprint then raise exception 'CONFLICT'; end if;
    return booking_json(bid);
  end if;

  select content into cfg from site_settings;
  if not p_admin and not coalesce((cfg->>'bookingEnabled')::boolean,false) then raise exception 'UNAVAILABLE'; end if;
  if p_input ? 'serviceIds' then
    select array_agg(value::uuid order by ord) into ids from jsonb_array_elements_text(p_input->'serviceIds') with ordinality as item(value,ord);
  else
    ids:=array[(p_input->>'serviceId')::uuid];
  end if;
  if coalesce(cardinality(ids),0) not between 1 and 8 then raise exception 'VALIDATION'; end if;

  for svc in select * from services where id=any(ids) and active order by id for share loop
    matched:=matched+1;
    duration:=duration+svc.duration_minutes;
    price:=price+svc.price_cents;
    items:=items||jsonb_build_object('id',svc.id,'name',svc.name,'priceCents',svc.price_cents,'durationMinutes',svc.duration_minutes);
  end loop;
  if matched<>cardinality(ids) then raise exception 'NOT_FOUND'; end if;
  select array_agg(item->>'name' order by array_position(ids,(item->>'id')::uuid)),
         jsonb_agg(item order by array_position(ids,(item->>'id')::uuid))
    into saved_names,items from jsonb_array_elements(items) item;

  st:=(p_input->>'startsAt')::timestamptz;
  perform assert_booking_time(st);
  if st<now()+interval '30 minutes' then raise exception 'TOO_LATE'; end if;
  en:=st+make_interval(mins=>duration);

  for pro in select * from professionals p
    where p.active and (p_input->>'professionalId' is null or p.id=(p_input->>'professionalId')::uuid)
      and not exists(select from unnest(ids) as requested(id) where not exists(
        select from professional_services ps where ps.professional_id=p.id and ps.service_id=requested.id))
    order by p.id
  loop
    perform pg_advisory_xact_lock(hashtextextended(pro.id::text,0));
    if exists(select from professionals where id=pro.id and active)
      and not exists(select from unnest(ids) as requested(id) where not exists(
        select from professional_services ps where ps.professional_id=pro.id and ps.service_id=requested.id))
      and can_fit(pro.id,st,en)
    then
      insert into customers(name,phone,email)
      values(trim(p_input#>>'{customer,name}'),p_input#>>'{customer,phone}',nullif(p_input#>>'{customer,email}',''))
      returning id into cid;
      insert into bookings(service_id,professional_id,customer_id,service_name,professional_name,
        price_cents,duration_minutes,starts_at,ends_at,token_hash,service_items,notes,request_fingerprint)
      values(ids[1],pro.id,cid,array_to_string(saved_names,' + '),pro.name,price,duration,st,en,p_token_hash,items,note,fingerprint)
      returning id into bid;
      return booking_json(bid);
    end if;
  end loop;
  raise exception 'CONFLICT';
end$$;

revoke all on function list_service_slots(uuid[],uuid,date,int) from public,anon,authenticated,service_role;
grant execute on function list_service_slots(uuid[],uuid,date,int) to service_role;

create or replace function admin_overview()returns jsonb language plpgsql security definer set search_path=public as $$
 declare result jsonb;
 begin
 if not is_admin()then raise exception 'UNAUTHORIZED';end if;
 select jsonb_build_object('today',(select count(*)from bookings where(starts_at at time zone 'America/Sao_Paulo')::date=(now()at time zone 'America/Sao_Paulo')::date and status='confirmed'),'customers',(select count(distinct phone)from customers),'services',(select count(*)from services where active),'revenue',(select coalesce(sum(price_cents),0)from bookings where status='completed'and date_trunc('month',starts_at at time zone 'America/Sao_Paulo')=date_trunc('month',now()at time zone 'America/Sao_Paulo')),'next',(select coalesce(jsonb_agg(booking_json(id)order by starts_at),'[]')from(select id,starts_at from bookings where status='confirmed'and starts_at>=now()order by starts_at limit 8)b),'chart',(select jsonb_agg(jsonb_build_object('date',d,'count',(select count(*)from bookings where(starts_at at time zone 'America/Sao_Paulo')::date=d::date and status<>'cancelled'))order by d)from generate_series((now()at time zone 'America/Sao_Paulo')::date-6,(now()at time zone 'America/Sao_Paulo')::date,interval'1 day')d))into result;
 return result||jsonb_build_object('forecast',(
   select jsonb_build_object(
     'day',coalesce(sum(price_cents) filter(where d=local_day),0),
     'week',coalesce(sum(price_cents) filter(where date_trunc('week',d)=date_trunc('week',local_day)),0),
     'month',coalesce(sum(price_cents) filter(where date_trunc('month',d)=date_trunc('month',local_day)),0))
   from (select price_cents,(starts_at at time zone 'America/Sao_Paulo')::date d
         from bookings where status in ('confirmed','completed')) totals
   cross join (select (now() at time zone 'America/Sao_Paulo')::date local_day) calendar
 ));
 end$$;
revoke all on function admin_overview()from public;grant execute on function admin_overview()to authenticated;
create function admin_list_booking_range(p_date date default null,p_pro uuid default null,p_customer uuid default null,p_status text default null,p_offset int default 0,p_days int default 1)returns jsonb language plpgsql security definer set search_path=public as $$
 declare rows jsonb;total int;
 begin
 if not is_admin()then raise exception 'UNAUTHORIZED';end if;
 if p_offset<0 or p_days not in (1,7) then raise exception 'VALIDATION';end if;
 select count(*)into total from bookings where(p_date is null or(starts_at at time zone 'America/Sao_Paulo')::date between p_date and p_date+p_days-1)and(p_pro is null or professional_id=p_pro)and(p_customer is null or customer_id=p_customer)and(p_status is null or status=p_status);
 select coalesce(jsonb_agg(booking_json(id)||jsonb_build_object('customerId',customer_id)order by starts_at asc),'[]')into rows from(select id,customer_id,starts_at from bookings where(p_date is null or(starts_at at time zone 'America/Sao_Paulo')::date between p_date and p_date+p_days-1)and(p_pro is null or professional_id=p_pro)and(p_customer is null or customer_id=p_customer)and(p_status is null or status=p_status)order by starts_at asc,id limit 200 offset p_offset)b;
 return jsonb_build_object('items',rows,'total',total);
 end$$;
revoke all on function admin_list_booking_range(date,uuid,uuid,text,int,int)from public,anon,authenticated,service_role;grant execute on function admin_list_booking_range(date,uuid,uuid,text,int,int)to authenticated;
