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
await call(post,401)
await call({action:'login',password:'incorrect'},401)
await call({action:'login',password:process.env.TEST_PASS})
await call(post,403,'https://example.org')
await call(post)
await call(post,409)
assert.equal((await fetch(base+'/posts/test-post')).status,404)
await call({...post,create:false,publish:true})
assert.match(await (await fetch(base+'/posts/test-post')).text(),/I am here/)
await call({...post,create:false})
assert.equal((await fetch(base+'/posts/test-post')).status,404)
await call({action:'logout'})
await call({action:'list'},401)
