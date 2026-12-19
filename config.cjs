'use strict'
const path=require('node:path')
const {createHash}=require('node:crypto')
const port=Number(process.env.PORT||8633)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('请设置有效端口')
const host=process.env.BIND||'127.0.0.1'
const file=path.resolve(__dirname,process.env.DB||path.join(process.env.SAIG_DATA||'.','data.sqlite'))
const instance=createHash('sha256').update(JSON.stringify([__dirname,file,host])).digest('hex')
module.exports={file,port,host,instance}
