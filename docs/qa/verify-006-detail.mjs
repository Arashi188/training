import fs from "node:fs"; import path from "node:path";
function loadEnv(file){const p=path.resolve(process.cwd(),file); if(!fs.existsSync(p)) return; for(const line of fs.readFileSync(p,"utf8").split(/\r?\n/)){const t=line.trim(); if(!t||t.startsWith("#")) continue; const i=t.indexOf("="); if(i===-1) continue; const k=t.slice(0,i).trim(); let v=t.slice(i+1).trim(); if((v.startsWith('"')&&v.endsWith('"'))||(v.startsWith("'")&&v.endsWith("'"))) v=v.slice(1,-1); if(!(k in process.env)) process.env[k]=v}}
loadEnv(".env.agent");
const ref=process.env.STAGING_SUPABASE_REF||process.env.SUPABASE_PROJECT_REF; const token=process.env.SUPABASE_ACCESS_TOKEN; const prodRef=process.env.PROD_SUPABASE_REF||"";
if(!ref||!token){console.error("missing env"); process.exit(2)} if(prodRef&&ref===prodRef){console.error("prod ref match"); process.exit(3)}
const sql=`select
  (select count(*)::int from information_schema.columns where table_schema='public' and table_name='courses' and column_name='voice_enabled') as courses_voice_enabled_col,
  (select count(*)::int from information_schema.tables where table_schema='public' and table_name='pronunciations') as pronunciations_table,
  (select count(*)::int from pg_policies where schemaname='public' and tablename='pronunciations') as pronunciations_policies,
  (select count(*)::int from pg_trigger t join pg_class c on c.oid=t.tgrelid join pg_namespace n on n.oid=c.relnamespace where n.nspname='public' and c.relname='pronunciations' and not t.tgisinternal) as pronunciations_triggers;`;
const res=await fetch(`https://api.supabase.com/v1/projects/${ref}/database/query`,{method:"POST",headers:{Authorization:`Bearer ${token}`,"Content-Type":"application/json"},body:JSON.stringify({query:sql})});
const text=await res.text(); if(!res.ok){console.error(text); process.exit(1)} console.log(text);
