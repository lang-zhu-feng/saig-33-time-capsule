'use strict'
const http=require('node:http')
const {port,instance}=require('./config.cjs'),url='http://127.0.0.1:'+port+'/'
function fail(){console.error('端口 '+port+' 正在使用其他服务、工程或数据库，或服务无响应。请核对启动窗口。');process.exitCode=1}
const req=http.get(url+"health",{timeout:3000},r=>{
 let data=[]
 r.on('data',b=>data.push(b))
 r.on('end',()=>{
  try{if(r.statusCode!==200||JSON.parse(Buffer.concat(data)).instance!==instance)return fail()}catch{return fail()}
  console.log('Already running. Opening '+url)
  if(!process.env.SAIG_HEADLESS)require('node:child_process').execFile('rundll32.exe',['url.dll,FileProtocolHandler',url],{windowsHide:true},e=>{if(e)fail()})
 })
})
req.on('timeout',()=>req.destroy(new Error('timeout')))
req.on('error',e=>{
 if(e.code!=='ECONNREFUSED')return fail()
 console.log('Starting '+url+' Keep this window open.')
 require('./server.cjs')
})
