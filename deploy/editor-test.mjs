import assert from 'node:assert/strict'
const base='http://127.0.0.1:8802'
let cookie=''
async function call(data,status=200,origin='https://englishteachthink.com'){
 const r=await fetch(base+'/api/editor',{method:'POST',headers:{cookie,origin,'content-type':'application/json'},body:JSON.stringify(data)})
 assert.equal(r.status,status,data.action+' '+r.status)
 if(data.action==='login'&&r.ok)cookie=r.headers.get('set-cookie').split(';')[0]
 return r.json()
}
const post={action:'save',title:'Пример',slug:'test-post',summary:'Анонс',body:'## Пример\n\n> I am here.',create:true,publish:false}
import {createRequire} from 'node:module'
import {readFile} from 'node:fs/promises'
const sharp=createRequire(process.cwd()+'/package.json')('sharp')
const upload=body=>fetch(base+'/api/editor',{method:'POST',headers:{cookie,origin:'https://englishteachthink.com','content-type':'application/octet-stream'},body})
assert.equal((await upload('bad')).status,401)
await call(post,401)
await call({action:'login',password:'incorrect'},401)
await call({action:'login',password:process.env.TEST_PASS})
await call(post,403,'https://example.org')
assert.equal((await upload('bad')).status,422)
const bytes=await sharp({create:{width:9000,height:6000,channels:3,background:'#abcd12'}}).jpeg().toBuffer()
const result=await upload(bytes)
assert.equal(result.status,201)
const image=await result.json()
assert.ok(bytes.equals(await readFile(process.env.ETT_MEDIA+'/'+image.id+'/original')))
assert.deepEqual(image.widths,[640,1280,1920,2560])
post.photo={id:image.id,license:'Standard',stock:'123',artist:'Test',alt:'London',licensed:'2026-03-19'}
const path='/photos/test-post/'+image.id+'-'
const full=path+'full.webp'
const sitemap=async()=>await (await fetch(base+'/sitemap.xml')).text()
await call(post)
assert.equal((await fetch(base+full)).status,404)
assert.match((await call({action:'open',slug:post.slug})).photo.preview,/^data:image/)
await call({...post,create:false,publish:true,photo:{...post.photo,alt:''}},400)
await call(post,409)
assert.equal((await fetch(base+'/posts/test-post')).status,404)
await call({...post,create:false,publish:true})
assert.match(await (await fetch(base+'/posts/test-post')).text(),/I am here/)
for(const w of [...image.widths,'full']){
 const r=await fetch(base+path+w+'.webp')
 assert.equal(r.headers.get('content-type'),'image/webp')
 const m=await sharp(Buffer.from(await r.arrayBuffer())).metadata()
 assert.equal(m.width,w==='full'?9000:w)
 if(w==='full')assert.equal(m.height,6000)
}
assert.equal((await fetch(base+path+'original')).status,404)
assert.ok((await sitemap()).includes(full))
const html=await (await fetch(base+'/posts/test-post')).text()
assert.match(html,/ImageObject/)
assert.match(html,/Test \/ Shutterstock.com/)
assert.match(html,/alt="London"/)
assert.ok(!html.includes('2026-03-19'))
await call({...post,create:false})
assert.equal((await fetch(base+full)).status,404)
assert.ok(!(await sitemap()).includes(full))
assert.equal((await fetch(base+'/posts/test-post')).status,404)
await call({action:'logout'})
await call({action:'list'},401)
