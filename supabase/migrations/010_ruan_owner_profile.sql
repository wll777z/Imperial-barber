-- Register the public profile. Administrative Auth identities are granted separately.
do $$
declare
  ruan_id uuid;
begin
  select id into ruan_id
  from public.professionals
  where id = '5a2dd616-ffd8-48f9-934e-84415b890316'::uuid or lower(btrim(name)) = 'ruan'
  order by (id = '5a2dd616-ffd8-48f9-934e-84415b890316'::uuid) desc, active desc, sort_order, id
  limit 1;

  if ruan_id is null then
    insert into public.professionals(id, name, specialty, sort_order)
    select '5a2dd616-ffd8-48f9-934e-84415b890316'::uuid, 'Ruan', 'Barbeiro',
           coalesce(max(sort_order), -1) + 1
    from public.professionals
    returning id into ruan_id;
  end if;

  update public.site_settings
  set content = content || jsonb_build_object(
    'ownerProfessionalId', ruan_id,
    'instagram', 'https://www.instagram.com/_j.ncortes_/'
  )
  where id = true;
end
$$;
