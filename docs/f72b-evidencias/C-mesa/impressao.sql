select
 (select md5(string_agg(schemaname||'|'||tablename||'|'||policyname||'|'||cmd||'|'||permissive||'|'||array_to_string(roles,',')||'|'||coalesce(qual,'∅')||'|'||coalesce(with_check,'∅'), E'\n' order by schemaname, tablename, policyname)) from pg_policies) as pol_md5,
 (select count(*) from pg_policies) as pol_n,
 (select md5(string_agg(p.proname||'|'||pg_get_function_identity_arguments(p.oid)||'|'||pg_get_functiondef(p.oid)||'|'||coalesce(p.proacl::text,'∅')||'|'||coalesce(obj_description(p.oid,'pg_proc'),'∅')||'|'||pg_get_userbyid(p.proowner), E'\n' order by p.proname, pg_get_function_identity_arguments(p.oid))) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f') as fn_md5,
 (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f') as fn_n,
 (select count(*) from pg_proc p where p.pronamespace='public'::regnamespace and p.prokind='f' and p.prosecdef) as fn_secdef,
 (select count(*) from pg_policies where (coalesce(qual,'')||' '||coalesce(with_check,'')) ~ '\m(e_admin|pode_escrever|papel_atual)\(\)') as citam;
