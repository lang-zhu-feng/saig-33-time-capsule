'use strict'
const fs=require('node:fs'),path=require('node:path'),cp=require('node:child_process')
const assert=require('node:assert/strict'),{once}=require('node:events')
const {chromium}=require('playwright'),{randomUUID}=require('node:crypto'),{DatabaseSync}=require('node:sqlite')
const filming=false,PORT=String(process.env.CAPSULE_TEST_PORT||(filming?29134:29133))
assert(Number.isInteger(+PORT)&&+PORT>=1024&&+PORT<=65535&&+PORT!==8633)
const files='启动.cmd config.cjs launch.cjs server.cjs storage.cjs business.cjs index.html style.css app.js base.js recovery.js'.split(' ')
const out=path.join(__dirname,'截图','09-'+(filming?'录制-':'')+new Date().toISOString().replace(/[:.]/g,'-'))
fs.mkdirSync(out,{recursive:true})
fs.mkdirSync(path.join(__dirname,'tmp'),{recursive:true})
const root=fs.mkdtempSync(path.join(__dirname,'tmp','release33-')),DB=path.join(root,'private','data.sqlite')
const env={...process.env,PORT,DB:'',NODE_PATH:'',BIND:'127.0.0.1',SAIG_DATA:path.dirname(DB),SAIG_HEADLESS:'1'}
const url='http://127.0.0.1:'+PORT+'/',report={PORT,files,tests:[],errors:[],runtime:process.version}
let browser,server
const wait=t=>new Promise(r=>setTimeout(r,t))
async function stop(){
 if(server&&server.exitCode===null&&server.signalCode===null){const done=once(server,'exit');server.kill();await done}
}
async function start(){
 await new Promise((resolve,reject)=>{
  const s=require('node:net').createServer()
  s.on('error',reject).listen(+PORT,'127.0.0.1',()=>s.close(resolve))
 })
 server=cp.spawn(process.execPath,['launch.cjs'],{cwd:root,env,windowsHide:true})
 await new Promise((done,fail)=>{
  const t=setTimeout(()=>fail(Error('启动超时')),12000)
  server.stdout.on('data',b=>{if(b.toString().includes('READY')){clearTimeout(t);done()}})
  server.once('exit',()=>{clearTimeout(t);fail(Error('未就绪'))})
 })
 assert.equal((await(await fetch(url+'health')).json()).project,33)
}
function checkDB(n){
 const db=new DatabaseSync(DB,{readOnly:true})
 try{
  assert.equal(db.prepare('pragma integrity_check').get().integrity_check,'ok')
  const rows=db.prepare('select count(*) as n,sum(checked) as checked from cards join read_receipts using(card)').get()
  assert.equal(rows.n,n);assert.equal(rows.checked,n)
  assert.equal(db.prepare('select count(*) as n from cards').get().n,n)
  report.sqlite={...rows,version:db.prepare('select sqlite_version() as v').get().v}
 }finally{db.close()}
}
async function open(width,height,colorScheme){
 const p=await browser.newPage({viewport:{width,height},colorScheme,hasTouch:width<600,isMobile:width<600})
 p.setDefaultTimeout(6500)
 p.on('pageerror',e=>report.errors.push(e.name))
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort())
 await p.goto(url);await p.waitForSelector('#line')
 return p
}
async function check(p,id,name){
 const el=p.locator('#'+id)
 await el.waitFor();await el.scrollIntoViewIfNeeded()
 const layout=await el.evaluate(e=>{
  const r=e.getBoundingClientRect(),hit=document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)
  return {theme:getComputedStyle(document.documentElement).colorScheme,overflow:document.documentElement.scrollWidth-innerWidth,clickable:e===hit||e.contains(hit)}
 })
 assert(layout.overflow<=0&&layout.clickable,name+' '+id+' '+JSON.stringify(layout))
 if(name)await p.screenshot({path:path.join(out,name+'.png'),mask:[p.locator('#uri:visible,#pass:visible,#again:visible,#address:visible,#password:visible')],maskColor:'#9a8978'})
 return layout
}
async function matrix(){
 for(const cmd of ['启动.cmd']){
  const r=cp.spawnSync('cmd.exe',['/d','/c',cmd],{env,cwd:root,windowsHide:true,timeout:7000,encoding:'utf8'})
  assert(r.status===0&&r.stdout.includes('Already running'))
 }
 const post=body=>fetch(url+'api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)})
 for(const op of ['list','read','save','ack']){
  const res=await post({op,card:'b'.repeat(32),confirm:false})
  assert.equal(res.status,400)
 }
 assert.equal((await post({op:'save',card:'b'.repeat(32),confirm:true})).status,400)
 assert(!fs.existsSync(path.dirname(DB)))
 report.start='本机启动入口复用成功，无授权、空库查卡及不完整请求均拒绝，数据目录不存在'
 const unsupported=await open(390,844,'dark')
 await unsupported.fill('#line','看晚霞。');await unsupported.tap('#finish');await unsupported.tap('#preview')
 const trial=randomUUID()
 await unsupported.fill('#pass',trial);await unsupported.fill('#again',trial);await unsupported.check('#ok')
 await unsupported.evaluate(()=>Object.defineProperty(window.crypto,'subtle',{value:undefined}))
 await unsupported.tap('#save');await unsupported.getByText(/无法安全处理/).waitFor()
 assert(!fs.existsSync(DB))
 await unsupported.close()
 report.unsupported='模拟本机不支持 Web Crypto，阻止提交，保留可编辑内容'
 let n=0,last,link,key,expected,source
 for(const [w,h] of [[320,568],[390,844],[1280,720]]){
  const p=await open(w,h,'light')
  const exec=id=>w<600?p.tap('#'+id):p.press('#'+id,'Enter')
  for(const theme of ['light','dark']){
   const name=theme+'-'+w
   await p.goto(url);await p.emulateMedia({colorScheme:theme})
   let calls=0
   const log=r=>{if(r.url().endsWith('/api'))calls++}
   p.on('request',log)
   await exec('finish');await p.waitForSelector('#lineError')
   await p.fill('#line','我不想忘记江边的晚霞。')
   const layout=await check(p,'next',name+'-首问')
   assert.equal(layout.theme,theme)
   await exec('next')
   await p.fill('#line','也许明年再来。');await exec('finish')
   const raw=await p.inputValue('#draft')
   await p.fill('#draft','');await exec('preview');await p.waitForSelector('#draftError')
   expected=raw.replace('明年','明年春天')
   await p.fill('#draft',expected);await p.selectOption('#theme','2')
   await check(p,'preview',name+'-核对')
   await exec('preview');await exec('save');await p.waitForSelector('#okError')
   assert.equal(await p.locator('.issue').count(),3)
   assert.equal(await p.evaluate(()=>document.activeElement.id),'pass')
   await check(p,'pass',name+'-纠错')
   key=randomUUID()
   await p.fill('#pass',key);assert.equal(await p.locator('.issue').count(),2)
   await p.fill('#again',key);assert.equal(await p.locator('.issue').count(),1)
   await p.check('#ok');assert.equal(await p.locator('.issue').count(),0)
   assert.equal(calls,0)
   if(!n)assert(!fs.existsSync(DB))
   await check(p,'save')
   await exec('save');await p.waitForSelector('#link')
   assert.equal(calls,1)
   link=p.url()
   assert(!await p.isVisible('#uri'))
   assert(!await p.isVisible('#write'))
   await check(p,'offline',name+'-封存')
   const download=p.waitForEvent('download');await exec('offline')
   source=path.join(root,'letter'+n+'.html')
   await(await download).saveAs(source)
   await p.reload();await p.waitForSelector('#unlock')
   assert(!await p.locator('.stationery').count())
   await p.fill('#pass',key);await exec('unlock');await p.waitForSelector('#lock')
   assert.equal(await p.textContent('.stationery p'),expected)
   await exec('ack');await p.getByText(/已确认试读成功/).waitFor()
   await check(p,'lock',name+'-重读')
   await exec('lock');assert.equal(await p.locator('.stationery').count(),0)
   p.off('request',log)
   checkDB(++n);report.tests.push({w,h,...layout,preConfirmRequests:0,readBack:true})
   console.log('OK',name)
  }
  if(last)await last.close()
  last=p
 }
 await stop();await start()
 const guest=await open(390,844,'dark')
 await guest.tap('#find');await guest.fill('#address','bad');await guest.tap('#goCard')
 await guest.waitForSelector('#addressError')
 await check(guest,'address','找回-校验')
 await guest.fill('#address',link);await guest.tap('#goCard');await guest.waitForSelector('#unlock')
 await guest.fill('#pass',key);await guest.tap('#unlock');await guest.waitForSelector('#lock')
 assert.equal(await guest.textContent('.stationery p'),expected)
 await guest.tap('#refresh');await guest.getByText(/已确认试读成功/).waitFor()
 await guest.tap('#lock');await guest.tap('#home')
 await guest.tap('#find')
 await guest.setInputFiles('#localFile',{name:'bad.html',mimeType:'text/html',buffer:Buffer.from('<script>throw Error()</script>')})
 await guest.waitForSelector('#localFileError')
 let requests=0
 guest.on('request',()=>requests++)
 await guest.context().setOffline(true)
 await guest.setInputFiles('#localFile',source)
 await guest.waitForSelector('#unlock')
 await guest.fill('#pass','wrong');await guest.tap('#unlock');await guest.waitForSelector('#passError')
 assert.equal(await guest.inputValue('#pass'),'')
 await guest.fill('#pass',key);await guest.tap('#unlock');await guest.waitForSelector('#lock')
 assert.equal(await guest.textContent('.stationery p'),expected)
 assert(!await guest.locator('#ack').count())
 await guest.keyboard.press('Escape')
 assert.equal(await guest.locator('.stationery').count(),0)
 assert.equal(requests,0)
 report.recovery='重启后新会话通过本机卡址解锁，回执可查。错误文件被拒，断网导入 HTML，错口令清空，正确后逐字读回，Esc 锁回，零网络请求。'
 const standalone=await browser.newPage({viewport:{width:320,height:568},colorScheme:'dark'})
 await standalone.context().setOffline(true)
 await standalone.goto(require('node:url').pathToFileURL(source).href)
 await standalone.fill('#password',key);await standalone.press('#password','Enter')
 await standalone.waitForSelector('#read p')
 assert.equal(await standalone.textContent('#read p'),expected)
 await check(standalone,'close','离线-深色')
 await standalone.click('#close');assert.equal(await standalone.textContent('#read'),'')
 checkDB(n)
}
async function run(){
 try{
  for(const f of files)fs.copyFileSync(path.join(__dirname,f),path.join(root,f))
  await start()
  browser=await chromium.launch({channel:'msedge',headless:true})
  report.edge=browser.version()
  await matrix()
  assert.deepEqual(report.errors,[])
  fs.writeFileSync(path.join(out,'实测.json'),JSON.stringify(report,null,2))
  console.log('通过',path.relative(__dirname,out))
 }finally{
  try{await browser?.close()}finally{await stop();fs.rmSync(root,{recursive:true,force:true,maxRetries:5})}
 }
}
run().catch(e=>{console.error(e.name,e.stack?.split('\n').filter(l=>l.includes('.cjs:')).join(' '));process.exitCode=1})

