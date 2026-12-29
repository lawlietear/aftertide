// Serve only the single-file release, never the working directory.
// The server lives for this terminal session and binds one LAN address.
import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {networkInterfaces} from 'node:os'
import {spawnSync} from 'node:child_process'
import {fileURLToPath} from 'node:url'
import {gzipSync} from 'node:zlib'

export function mobileServer(file){
  const html=readFileSync(file),gzip=gzipSync(html,{level:2})
  return createServer((req,res)=>{
    if(req.url!=='/'||!['GET','HEAD'].includes(req.method)){
      res.writeHead(404);res.end();return
    }
    const compress=/\bgzip\b/.test(req.headers['accept-encoding']||'')
    const data=compress?gzip:html
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':data.length,
      'Cache-Control':'no-store','Vary':'Accept-Encoding',...(compress?{'Content-Encoding':'gzip'}:{})})
    res.end(req.method==='HEAD'?null:data)
  })
}
if(import.meta.main){
  const nets=Object.entries(networkInterfaces()).filter(([name])=>/^(en\d+|eth|wlan|wl|Wi-Fi|以太网|Ethernet)/i.test(name))
  const host=nets.flatMap(([,items])=>items).find(s=>s.family==='IPv4'&&!s.internal&&/^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)/.test(s.address))
  if(!host){
    console.error('没有找到局域网地址。请将电脑和手机连到同一局域网后重试。')
    process.exit(1)
  }
  const server=mobileServer(new URL('../release/末日潮汐.html',import.meta.url))
  const port=5329
  server.on('error',e=>{
    console.error(e.code==='EADDRINUSE'?'端口 5329 正在使用，请检查是否已打开手机试玩。':e.message)
    process.exitCode=1
  })
  server.listen(port,host.address,()=>{
    const url='http://'+host.address+':'+port+'/'
    console.log('\n  末日潮汐    /    手机试玩\n')
    console.log('  手机连到同一局域网，用浏览器打开 '+url)
    console.log('  仅分享游戏单文件。按 Control + C 停止。\n')
    if(process.platform==='darwin'&&process.stdout.isTTY&&process.stdout.columns>=40){
      const qr=spawnSync('/usr/bin/swift',[fileURLToPath(new URL('phone-code.swift',import.meta.url)),url],{encoding:'utf8',timeout:20000})
      if(qr.status===0)process.stdout.write(qr.stdout)
    }
  })
}
