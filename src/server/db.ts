import { Pool, type PoolClient, type QueryResultRow, type QueryResult, type QueryConfig } from 'pg';

const globalDatabase = globalThis as typeof globalThis & { axisPool?: Pool };
const deadlines=new WeakMap<PoolClient,number>();
type TimedQuery=QueryConfig<unknown[]> & {query_timeout:number};
export function databaseConfigured() { return Boolean(process.env.DATABASE_URL); }
export function database() {
  if (!databaseConfigured()) throw new Error('DATABASE_NOT_CONFIGURED');
  if (!globalDatabase.axisPool) {
    globalDatabase.axisPool = new Pool({ connectionString: process.env.DATABASE_URL, max: 4,
      connectionTimeoutMillis: 4000, idleTimeoutMillis: 15000, statement_timeout: 10000, query_timeout:12000,
      application_name: 'axis-site' });
    globalDatabase.axisPool.on('error', () => console.error('axis.database.connection_failed'));
  }
  return globalDatabase.axisPool;
}
export async function query<T extends QueryResultRow = QueryResultRow>(sql: string, values: unknown[] = [], client?: PoolClient):Promise<QueryResult<T>> {
  const deadline=client?deadlines.get(client):undefined;
  if(deadline&&deadline<=Date.now())throw new Error('DATABASE_DEADLINE_EXCEEDED');
  const config:TimedQuery={text:sql,values,query_timeout:deadline?Math.max(1,Math.min(12000,deadline-Date.now())):12000};
  return (client || database()).query<T>(config);
}
export async function transaction<T>(run: (client: PoolClient) => Promise<T>,deadline?:number): Promise<T> {
  const client = await database().connect();
  if(deadline)deadlines.set(client,deadline);let broken=false;
  try { await query('BEGIN',[],client); const result = await run(client); await query('COMMIT',[],client); return result; }
  catch (error) { try{const rollback:TimedQuery={text:'ROLLBACK',query_timeout:2000};await client.query(rollback);}catch{broken=true;}throw error; }
  finally { deadlines.delete(client);client.release(broken); }
}
