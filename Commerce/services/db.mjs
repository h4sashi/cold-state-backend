import pg from 'pg';
import { setTimeout as delay } from 'node:timers/promises';
export const createPool=connectionString=>new pg.Pool({connectionString,max:8,connectionTimeoutMillis:10000,application_name:'sleepy-sailor-commerce'});
export async function transaction(pool,work) {
 for(let attempt=0;;attempt++) {
  const client=await pool.connect();
  try {
   await client.query('BEGIN');
   await client.query("SET LOCAL statement_timeout='15s'");
   const value=await work(client);
   await client.query('COMMIT');
   return value;
  } catch(error) {
   await client.query('ROLLBACK').catch(()=>{});
   if(!['40001','40P01'].includes(error.code)||attempt>=3) throw error;
  } finally { client.release(); }
  await delay(20*2**attempt+Math.random()*20);
 }
}
export async function assertRuntimeRole(pool) {
 const {rows:[role]}=await pool.query(`SELECT r.rolsuper,r.rolbypassrls,pg_has_role(current_user,'economy_runtime','member') AS member,
  has_table_privilege(current_user,'economy.wallets','UPDATE') AS wallet_writer FROM pg_roles r WHERE r.rolname=current_user`);
 if(!role||role.rolsuper||role.rolbypassrls||!role.member||role.wallet_writer) throw Error('restricted_runtime_role_required');
}
