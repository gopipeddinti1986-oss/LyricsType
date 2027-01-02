import { requireIdentity } from '../server/auth'
import { syncAccount, editProfile } from '../server/account'
import { getCoach } from '../server/coach'
import { raceAction } from '../server/races'
import { database } from '../server/db'
import { HttpError, object } from '../server/validation'
function json(data:unknown,status=200) {
  return Response.json(data,{status,headers:{'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'}})
}
export async function GET() {
  try {
    await database().query('SELECT 1')
    return json({status:'ok',database:true,auth:Boolean(process.env.NEON_AUTH_BASE_URL&&process.env.NEON_AUTH_JWKS_URL),groq:Boolean(process.env.GROQ_API_KEY)})
  } catch {return json({status:'unavailable'},503)}
}
export async function POST(request:Request) {
  try {
    const identity=await requireIdentity(request)
    const raw=await request.text()
    if(raw.length>1000000)throw new HttpError(413,'Request too large.')
    let body
    try{body=object(JSON.parse(raw))}catch{throw new HttpError(400,'Invalid JSON.')}
    const {action}=body
    if(action==='sync')return json(await syncAccount(identity,body))
    if(action==='profile')return json(await editProfile(identity,body))
    if(action==='coach')return json(await getCoach(identity,body))
    if(typeof action==='string'&&action.startsWith('race'))return json(await raceAction(identity,action,body))
    throw new HttpError(400,'Unknown request.')
  }catch(error){
    if(error instanceof HttpError)return json({error:error.message},error.status)
    console.error('Cloud API request failed',error instanceof Error?error.name:'Unknown error')
    return json({error:'Cloud service unavailable. Please retry.'},500)
  }
}
