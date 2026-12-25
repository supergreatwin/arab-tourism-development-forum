// Build a separate candidate. Never alter the verified public Pages release.
import {build} from 'esbuild'
import {mkdir,copyFile,readFile,readdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
import {createHash} from 'node:crypto'
import assert from 'node:assert/strict'
const cwd=fileURLToPath(new URL('.',import.meta.url))
process.chdir(cwd)
const out='candidate'
await mkdir(out+'/portal',{recursive:true})
for(const f of ['index.html','portal.css','portal.js'])await copyFile('web/'+f,out+'/portal/'+f)
await build({entryPoints:['worker.js'],outfile:out+'/gateway.mjs',bundle:true,format:'esm',platform:'browser',minify:true})
const list=(await readdir(out,{recursive:true,withFileTypes:true})).filter(f=>f.isFile())
assert.equal(list.length,4,'Unexpected candidate files')
for (const name of ['portal/index.html','portal/portal.js','portal/portal.css','gateway.mjs']){
  const source=await readFile(out+'/'+name,'utf8')
  assert.doesNotMatch(source,/example\.invalid|sb_secret_[A-Za-z0-9_-]{8,}|fixture\.|[a-z0-9]{20}\.supabase\.co|127\.0\.0\.1:41793/, 'Review candidate '+name)
  console.log(createHash('sha256').update(source).digest('hex'),name)
}
