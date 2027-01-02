import pg from 'pg'
import { attachDatabasePool } from '@vercel/functions'
import { HttpError } from './validation.js'
let pool: pg.Pool | undefined
export function database() {
  if (!process.env.DATABASE_URL) throw new HttpError(503,'Cloud database is unavailable.')
  if (!pool) {
    pool = new pg.Pool({connectionString:process.env.DATABASE_URL,max:4,connectionTimeoutMillis:10000,idleTimeoutMillis:10000})
    pool.on('error',()=>console.error('Database pool connection failed'))
    attachDatabasePool(pool)
  }
  return pool
}
export async function transaction<T>(fn: (client:pg.PoolClient)=>Promise<T>):Promise<T> {
  const client = await database().connect()
  try {
    await client.query('BEGIN')
    const result = await fn(client)
    await client.query('COMMIT')
    return result
  } catch(e) {
    await client.query('ROLLBACK').catch(()=>{})
    throw e
  } finally {client.release()}
}
