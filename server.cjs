'use strict'
const http=require('node:http'),fs=require('node:fs'),paths=require('node:path')
const {file,port,host,instance}=require('./config.cjs')
class InputError extends Error{}
const check=(ok,msg='请检查输入内容')=>{if(!ok)throw new InputError(msg)}
const api=require('./storage.cjs')(file,check)
const types={'/':'text/html','/app.js':'text/javascript','/base.js':'text/javascript','/recovery.js':'text/javascript','/style.css':'text/css'}
const server=http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0]
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'")
 res.setHeader('Referrer-Policy','no-referrer')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Permissions-Policy','geolocation=(), camera=(), microphone=()')
 try {
  if(req.method==='GET'&&path==='/health'){
   res.setHeader('Content-Type','application/json')
   return res.end(JSON.stringify({ok:true,project:33,instance:req.socket.remoteAddress==='127.0.0.1'?instance:undefined}))
  }
  if(Object.hasOwn(types,path)&&req.method==='GET'){
   res.setHeader('Content-Type',types[path]+';charset=utf-8')
   return res.end(fs.readFileSync(paths.join(__dirname,path==='/'?'index.html':path.slice(1))))
  }
  check(req.method==='POST'&&path==='/api'&&req.headers['content-type']==='application/json','仅限本站请求')
  if(req.headers.origin)check(new URL(req.headers.origin).host===req.headers.host,'请从本站发起')
  let size=0,chunks=[]
  for await (const c of req){size+=c.length;check(size<=65536,'内容过长');chunks.push(c)}
  let body
  try{body=JSON.parse(Buffer.concat(chunks).toString('utf8'))}catch{throw new InputError('无法识别请求，请重试。')}
  const result=api(body)
  res.setHeader('Content-Type','application/json;charset=utf-8')
  res.end(JSON.stringify(result))
 }catch(e){
  const invalid=e instanceof InputError
  res.writeHead(invalid?400:503,{'Content-Type':'application/json;charset=utf-8'})
  res.end(JSON.stringify({error:invalid?e.message:'本机服务暂不可用，请检查数据目录权限与剩余空间后重试。'}))
 }
})
server.on('error',()=>{console.error('无法启动，请核对监听地址和端口是否可用。');process.exitCode=1})
server.listen(port,host,()=>{
 console.log('READY http://127.0.0.1:'+port+'/')
 if(process.argv.includes('--open')&&process.platform==='win32'&&!process.env.SAIG_HEADLESS)
  require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler','http://127.0.0.1:'+port+'/'],{windowsHide:true})
})
