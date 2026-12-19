'use strict'
const {DatabaseSync}=require('node:sqlite')
const fs=require('node:fs'),path=require('node:path')
const {business,validateSave}=require('./business.cjs')

// 在首次有效封存前，不创建数据库、目录、会话或草稿。
module.exports=(file,check)=>{
 let db,api
 function connect(){
  const conn=new DatabaseSync(file)
  try{
   conn.exec('pragma foreign_keys=on;pragma busy_timeout=5000;pragma user_version=1;')
   const one=(sql,...params)=>conn.prepare(sql).get(...params)
   const run=(sql,...params)=>conn.prepare(sql).run(...params)
   api=business({db:conn,one,run,check})
   db=conn
  }catch(e){conn.close();throw e}
 }
 return body=>{
  check(body&&typeof body==='object'&&['save','read','ack','receipt'].includes(body.op),'请选择有效操作。')
  if(body.op==='save')validateSave(body,check)
  if(!db){
   if(!fs.existsSync(file)){
    check(body.op==='save','查不到这张卡，请核对卡址和原服务，或使用离线副本。')
    fs.mkdirSync(path.dirname(file),{recursive:true})
   }
   connect()
  }
  db.exec(['save','ack'].includes(body.op)?'begin immediate':'begin')
  try{const result=api(body);db.exec('commit');return result}
  catch(e){db.exec('rollback');throw e}
 }
}
