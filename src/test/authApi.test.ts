// @vitest-environment node
import { beforeAll, afterAll, describe, expect, it, vi } from 'vitest'
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from 'jose'
const state=vi.hoisted(()=>({resolver:null as any}))
vi.mock('jose',async importOriginal=>{
  const jose=await importOriginal<typeof import('jose')>()
  return {...jose,createRemoteJWKSet:()=>state.resolver}
})
import { requireIdentity } from '../../server/auth'
import { POST } from '../../api/cloud'
const origin='https://auth.example.com'
let secret:Awaited<ReturnType<typeof generateKeyPair>>['privateKey']
let other:typeof secret
beforeAll(async()=>{
  const trusted=await generateKeyPair('EdDSA',{extractable:true})
  secret=trusted.privateKey
  other=(await generateKeyPair('EdDSA')).privateKey
  state.resolver=createLocalJWKSet({keys:[{...await exportJWK(trusted.publicKey),kid:'test'}]})
  vi.stubEnv('NEON_AUTH_BASE_URL',origin+'/auth')
  vi.stubEnv('NEON_AUTH_JWKS_URL',origin+'/auth/.well-known/jwks.json')
})
afterAll(()=>vi.unstubAllEnvs())
function token(options:{issuer?:string;audience?:string;role?:string;expiration?:string;banned?:boolean;key?:typeof secret;email?:string}={}){
  return new SignJWT({name:'Test Account',email:options.email??'test@example.com',role:options.role??'authenticated',banned:options.banned??false})
    .setProtectedHeader({alg:'EdDSA',kid:'test'}).setIssuer(options.issuer??origin).setAudience(options.audience??origin)
    .setSubject('test-account').setIssuedAt().setExpirationTime(options.expiration??'5m').sign(options.key??secret)
}
const req=(jwt?:string,body='{"action":"unknown"}')=>new Request('https://app.example.com/api/cloud',{method:'POST',headers:jwt?{Authorization:'Bearer '+jwt}:{},body})
describe('API authentication and request boundaries',()=>{
  it('accepts a genuinely signed JWT with the expected claims',async()=>{
    expect(await requireIdentity(req(await token()))).toEqual({id:'test-account',name:'Test Account',email:'test@example.com'})
  })
  it('returns HTTP 401 for anonymous and malformed tokens without using a database',async()=>{
    for(const jwt of [undefined,'not-a-jwt'])expect((await POST(req(jwt))).status).toBe(401)
  })
  it('rejects forged signatures, expired tokens, foreign issuers/audiences, banned and non-authenticated users',async()=>{
    for(const opts of [{key:other},{expiration:'-5m'},{issuer:'https://foreign.example.com'},{audience:'https://foreign.example.com'},{role:'admin'},{banned:true},{email:''}])
      await expect(requireIdentity(req(await token(opts)))).rejects.toMatchObject({status:401})
  })
  it('returns HTTP 400 for malformed bodies and unknown actions and HTTP 413 for oversized requests',async()=>{
    const jwt=await token()
    for(const body of ['not json','[]','null','{"action":"unknown"}'])expect((await POST(req(jwt,body))).status).toBe(400)
    expect((await POST(req(jwt,' '.repeat(1000001)))).status).toBe(413)
  })
})
