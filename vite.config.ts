import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath } from 'url'
import { createHash } from 'node:crypto'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), {
    name: 'lyricstype-offline-shell',
    apply: 'build',
    generateBundle(_options, bundle) {
      const paths = Object.keys(bundle).filter(path=>!path.endsWith('.map')).map(path=>'/'+path)
      const cache = 'lyricstype-' + createHash('sha256').update(paths.join('|')).digest('hex').slice(0,12)
      const source = `
      const CACHE=${JSON.stringify(cache)};
      const PATHS=${JSON.stringify([...new Set(['/','/audio/lofi-practice.mp3','/favicon.svg',...paths])])};
      self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(PATHS)).then(()=>self.skipWaiting())));
      self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('lyricstype-')&&key!==CACHE).map(key=>caches.delete(key)))).then(()=>self.clients.claim())));
      self.addEventListener('fetch',event=>{
        const request=event.request,url=new URL(request.url);
        if(request.method!=='GET'||url.origin!==self.location.origin)return;
        if(request.mode==='navigate'){event.respondWith(fetch(request).catch(()=>caches.match('/',{ignoreVary:true})));return;}
        if(request.headers.has('range')){
          if(!PATHS.includes(url.pathname))return;
          event.respondWith(caches.match(url.pathname,{ignoreVary:true}).then(async hit=>{
            if(!hit)return fetch(request);
            const bytes=await hit.arrayBuffer(),range=/^bytes=(\\d+)-(\\d*)$/.exec(request.headers.get('range')||'');
            if(!range)return fetch(request);
            const start=Number(range[1]),end=range[2]?Math.min(Number(range[2]),bytes.byteLength-1):bytes.byteLength-1;
            if(start>end||start>=bytes.byteLength)return new Response(null,{status:416,headers:{'Content-Range':'bytes */'+bytes.byteLength}});
            return new Response(bytes.slice(start,end+1),{status:206,headers:{'Content-Type':hit.headers.get('Content-Type')||'audio/mpeg','Content-Range':'bytes '+start+'-'+end+'/'+bytes.byteLength,'Content-Length':String(end-start+1),'Accept-Ranges':'bytes'}});
          }));return;
        }
        if(PATHS.includes(url.pathname))event.respondWith(caches.match(url.pathname,{ignoreVary:true}).then(hit=>hit||fetch(request)));
      });
      `
      this.emitFile({type:'asset',fileName:'sw.js',source})
    }
  }],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  // @ts-ignore vitest config
  test: {
    globals: true,
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
  },
})
