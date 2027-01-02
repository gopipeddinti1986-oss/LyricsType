import { createAuthClient } from '@neon/auth'
const authUrl=import.meta.env.VITE_NEON_AUTH_URL
export const isCloudConfigured=typeof authUrl==='string'&&authUrl.startsWith('https://')
export const authClient=isCloudConfigured?createAuthClient(authUrl):null
let identity:string|null=null
let cachedToken:{value:string;expires:number;userId:string}|null=null
export function setCloudIdentity(id:string|null) {if(identity!==id)cachedToken=null;identity=id}
export function getCloudIdentity(){return identity}
export class CloudError extends Error {constructor(public status:number,message:string){super(message)}}
export async function cloudRequest<T>(action:string,body:Record<string,unknown>={},expectedUserId=identity):Promise<T>{
  if(!authClient||!expectedUserId||identity!==expectedUserId)throw new CloudError(401,'Sign in to use cloud features.')
  const getToken=async()=>{
    if(!cachedToken||cachedToken.userId!==expectedUserId||cachedToken.expires<Date.now()){
      const result=await authClient.token()
      const token=result.data?.token
      if(!token||result.error)throw new CloudError(401,'Your session expired. Please sign in again.')
      // Server verifies the signature. This check only prevents stale client tasks
      // from being sent as a different signed-in user.
      let sub:string|undefined
      try{const raw=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');sub=JSON.parse(atob(raw)).sub}catch{}
      if(sub!==expectedUserId||identity!==expectedUserId)throw new CloudError(401,'Account changed.')
      cachedToken={value:token,expires:Date.now()+60000,userId:expectedUserId}
    }
    return cachedToken.value
  }
  let response:Response
  for(let i=0;i<2;i++){
    const token=await getToken()
    if(identity!==expectedUserId)throw new CloudError(401,'Account changed.')
    response=await fetch('/api/cloud',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+token},body:JSON.stringify({...body,action}),signal:AbortSignal.timeout(25000)})
    if(response.status!==401||i===1)break
    cachedToken=null
  }
  const data=await response!.json().catch(()=>null)
  if(!response!.ok)throw new CloudError(response!.status,data?.error||'Cloud request failed.')
  if(identity!==expectedUserId)throw new CloudError(401,'Account changed.')
  if(!data || typeof data!=='object' || Array.isArray(data) || 'error' in data)throw new CloudError(502,'Cloud response is invalid.')
  return data as T
}
