-- Prueba de seguridad del chat (crea 2 usuarios de prueba, simula mensajes, revisa RLS y BORRA todo al final).
-- Devuelve una tabla: prueba | esperado | obtenido | ok
create temp table if not exists _r (n serial, prueba text, esperado text, obtenido text, ok boolean);
truncate _r;
grant all on _r to authenticated, anon;          -- la tabla de resultados la escriben también los roles simulados
grant usage on sequence _r_n_seq to authenticated, anon;
do $$
declare
  ua uuid := gen_random_uuid(); ub uuid := gen_random_uuid(); aa uuid; ab uuid; c int; t text;
begin
  insert into auth.users (id, instance_id, email, raw_user_meta_data, aud, role, created_at, updated_at)
  values (ua, '00000000-0000-0000-0000-000000000000', 'prueba-a-'||left(ua::text,8)||'@chat.test', '{"full_name":"Prueba A"}', 'authenticated', 'authenticated', now(), now()),
         (ub, '00000000-0000-0000-0000-000000000000', 'prueba-b-'||left(ub::text,8)||'@chat.test', '{"full_name":"Prueba B"}', 'authenticated', 'authenticated', now(), now());
  select count(*) into c from public.profiles where id in (ua, ub);
  insert into _r(prueba,esperado,obtenido,ok) values ('perfiles creados al registrarse', '2', c::text, c = 2);

  insert into public.aprendices (owner, nombre) values (ua, 'PruebaChatA') returning id into aa;
  insert into public.aprendices (owner, nombre) values (ub, 'PruebaChatB') returning id into ab;
  insert into public.chat_vinculos (codigo, aprendiz_id, owner, tema, canal, chat_id, nombre, conectado_at) values
    ('TSTAA2', aa, ua, 'Tema prueba', 'telegram', '111', 'Prueba A', now()),
    ('TSTBB2', ab, ub, 'Tema prueba', 'app', 'app', 'Prueba B', now());
  -- lo que hace el Worker en cada turno: mensaje del alumno + respuesta del aprendiz + idea aprendida
  insert into public.chat_mensajes (codigo, aprendiz_id, owner, tema, canal, de, texto, emocion) values
    ('TSTAA2', aa, ua, 'Tema prueba', 'telegram', 'alumno', 'La basura llega al río por las quebradas', null),
    ('TSTAA2', aa, ua, 'Tema prueba', 'telegram', 'mascota', '¿Y a quién afecta más?', 'curioso'),
    ('TSTBB2', ab, ub, 'Tema prueba', 'app', 'alumno', 'Mensaje privado de B', null);
  insert into public.lecciones (aprendiz_id, owner, tema, tipo, concepto, resumen, claridad) values (aa, ua, 'Tema prueba', 'idea', 'Causa', 'La basura llega por las quebradas', 4);
  insert into public.lecciones (aprendiz_id, owner, tema, tipo, concepto, resumen, claridad) values (aa, ua, 'Tema prueba', 'idea', 'Efecto', 'Afecta a los barrios del sur', 3);
  select count(*) into c from public.lecciones where aprendiz_id = aa and hash is not null and prev_hash is not null;
  insert into _r(prueba,esperado,obtenido,ok) values ('lecciones del chat con cadena de hashes', '2', c::text, c = 2);
  select (select prev_hash from public.lecciones where aprendiz_id = aa order by id desc limit 1) = (select hash from public.lecciones where aprendiz_id = aa order by id asc limit 1) into t;
  insert into _r(prueba,esperado,obtenido,ok) values ('la 2.ª lección apunta al hash de la 1.ª', 'true', t, t = 'true');

  -- Ahora, como el usuario A con sesión iniciada (lo que ve el navegador)
  perform set_config('request.jwt.claims', json_build_object('sub', ua, 'role', 'authenticated')::text, true);
  execute 'set local role authenticated';
  select count(*) into c from public.chat_mensajes;
  insert into _r(prueba,esperado,obtenido,ok) values ('A ve solo sus mensajes', '2', c::text, c = 2);
  select count(*) into c from public.chat_mensajes where owner = ub;
  insert into _r(prueba,esperado,obtenido,ok) values ('A no ve mensajes de B', '0', c::text, c = 0);
  select count(*) into c from public.chat_vinculos;
  insert into _r(prueba,esperado,obtenido,ok) values ('A ve solo sus códigos', '1', c::text, c = 1);
  begin
    insert into public.chat_mensajes (aprendiz_id, owner, de, texto) values (ab, ub, 'mascota', 'mensaje falso');
    insert into _r(prueba,esperado,obtenido,ok) values ('A no puede escribir mensajes falsos', 'bloqueado', 'PERMITIDO', false);
  exception when others then
    insert into _r(prueba,esperado,obtenido,ok) values ('A no puede escribir mensajes falsos', 'bloqueado', 'bloqueado', true);
  end;
  begin
    update public.chat_vinculos set owner = ua where codigo = 'TSTBB2';
    get diagnostics c = row_count;
    insert into _r(prueba,esperado,obtenido,ok) values ('A no puede robar el código de B', '0 filas', c || ' filas', c = 0);
  exception when others then
    insert into _r(prueba,esperado,obtenido,ok) values ('A no puede robar el código de B', '0 filas', 'bloqueado', true);
  end;
  -- Sin sesión (anónimo)
  execute 'reset role';
  perform set_config('request.jwt.claims', '{"role":"anon"}', true);
  execute 'set local role anon';
  select count(*) into c from public.chat_mensajes;
  insert into _r(prueba,esperado,obtenido,ok) values ('Un visitante sin sesión no ve mensajes', '0', c::text, c = 0);
  execute 'reset role';

  -- Limpieza: borrar los usuarios de prueba (en cascada se va todo lo demás)
  delete from auth.users where id in (ua, ub);
  select count(*) into c from public.chat_mensajes where codigo in ('TSTAA2','TSTBB2');
  insert into _r(prueba,esperado,obtenido,ok) values ('datos de prueba borrados', '0', c::text, c = 0);
end $$;
select prueba, esperado, obtenido, case when ok then '✅' else '❌' end as ok from _r order by n;
