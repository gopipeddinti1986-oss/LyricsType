import { createRemoteJWKSet, jwtVerify } from 'jose'
import { HttpError } from './validation.js'
export interface Identity { id: string; name: string; email: string }
let jwks: ReturnType<typeof createRemoteJWKSet> | undefined
export async function requireIdentity(request: Request): Promise<Identity> {
  const token = request.headers.get('authorization')?.match(/^Bearer ([^ ]+)$/i)?.[1]
  if (!token) throw new HttpError(401, 'Please sign in.')
  const base = process.env.NEON_AUTH_BASE_URL, url = process.env.NEON_AUTH_JWKS_URL
  if (!base || !url) throw new HttpError(503,'Cloud authentication is unavailable.')
  jwks ??= createRemoteJWKSet(new URL(url))
  const issuer = new URL(base).origin
  try {
    const {payload} = await jwtVerify(token,jwks,{issuer,audience:issuer,algorithms:['EdDSA'],requiredClaims:['sub','exp','iat']})
    if(typeof payload.sub !== 'string' || !payload.sub || payload.sub.length > 200 || typeof payload.email !== 'string' || !payload.email || payload.role!=='authenticated' || payload.banned===true) throw new Error('Invalid identity')
    return {id:payload.sub,email:payload.email,name:typeof payload.name==='string'&&payload.name.trim()?payload.name.trim().slice(0,60):'Typist'}
  } catch {throw new HttpError(401,'Session expired or invalid. Please sign in again.')}
}
