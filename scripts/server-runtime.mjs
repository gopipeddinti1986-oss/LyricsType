// Verify the same native ESM resolution that production Node uses, instead
// of relying on Vitest/Vite's extensionless module resolver.
import {mkdtemp,rm} from 'node:fs/promises'
import {spawnSync} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
const output=await mkdtemp(resolve('.server-runtime-'))
try{
  const tsc=spawnSync(process.execPath,[resolve('node_modules/typescript/bin/tsc'),'-p','tsconfig.server.json','--noEmit','false','--outDir',output,'--rootDir','.'],{stdio:'inherit'})
  assert.equal(tsc.status,0)
  delete process.env.DATABASE_URL
  const {GET,POST}=await import(pathToFileURL(resolve(output,'api/cloud.js')).href)
  assert.equal((await GET()).status,503,'missing DB must be a controlled health response, not a crashed function')
  assert.equal((await POST(new Request('https://app.example.com/api/cloud',{method:'POST',body:'{}'}))).status,401)
  console.log('PASS: native Node ESM server import, controlled missing database and anonymous HTTP response')
}finally{await rm(output,{recursive:true,force:true})}
