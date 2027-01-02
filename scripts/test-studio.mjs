// Run against a disposable loopback origin. The Projects fixture is intercepted by Playwright.
import {spawn} from 'node:child_process'
import {createServer} from 'node:http'
import {mkdir,readFile} from 'node:fs/promises'
import {extname,resolve,sep} from 'node:path'
import {once} from 'node:events'
const root = resolve('dist/studio')
const dir = resolve('build/studio-tests')
await mkdir(dir,{recursive:true})
const types = {'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html',
  '.json':'application/json','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.svg':'image/svg+xml'}
const server = createServer(async (req,res)=>{
  try {
    const path = new URL(req.url,'http://localhost').pathname
    const file = resolve(root,'.'+path+(path.endsWith('/')?'index.html':''))
    if (!['GET','HEAD'].includes(req.method) || !file.startsWith(root+sep)) throw Error()
    const bytes = await readFile(file)
    res.writeHead(200,{'Content-Type':types[extname(file)]||'application/octet-stream'})
    res.end(bytes)
  } catch { res.writeHead(404).end() }
})
server.listen(0,'127.0.0.1')
await once(server,'listening')
try {
  const url = 'http://127.0.0.1:'+server.address().port+'/'
  for (const name of ['parity-test','demo-static','undo-test']) {
    const child = spawn(process.execPath,[resolve('tests/studio/'+name+'.cjs'),url],
      {cwd:dir,stdio:'inherit',env:{...process.env,PARITY_STATIC:'1'}})
    const [code] = await once(child,'exit')
    if (code !== 0) throw Error(name+' failed ('+code+')')
  }
} finally { server.close() }
