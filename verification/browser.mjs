import {chromium} from 'playwright'
import {execFileSync} from 'node:child_process'
import {resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {mkdirSync} from 'node:fs'
import {fileURLToPath} from 'node:url'

export async function browserCheck(target,check,w=1440,h=810) {
  if(process.platform==='darwin'){
    execFileSync('/usr/bin/swift',['-e','import CoreGraphics; guard CGWindowListCopyWindowInfo(.optionOnScreenOnly, kCGNullWindowID) != nil else { fatalError("Missing desktop session") }; print("WindowServer OK")'],{stdio:'inherit'})
  }
  const work=resolve(fileURLToPath(new URL('../temp',import.meta.url)))
  mkdirSync(work,{recursive:true})
  const b=await chromium.launch({channel:'chrome',headless:true,
    env:{...process.env,TMPDIR:work},args:['--no-first-run','--disable-background-timer-throttling','--disable-renderer-backgrounding','--no-default-browser-check']})
  try{
    console.log('Chrome',b.version())
    const context=await b.newContext({viewport:{width:w,height:h},deviceScaleFactor:1,acceptDownloads:false})
    const p=await context.newPage()
    const errors=[]
    p.on('pageerror',e=>{errors.push(e.message);console.error(e.message.slice(0,800))})
    p.on('console',m=>{if(m.type()==='error'||m.type()==='warning'){
      if(m.type()==='error')errors.push(m.text().slice(0,200))
      console.log(m.type(),m.text().slice(0,1100))
    }})
    const url=target.startsWith('http://127.0.0.1:')||target==='https://lawlietear.github.io/aftertide/'?target:pathToFileURL(resolve(target)).href
    await p.goto(url,{waitUntil:'load'})
    await check(p,errors)
    if(errors.length)throw Error('Rendering errors: '+errors.join(', ').slice(0,500))
  }finally{await b.close()}
}

export async function localPreview(page,check,w,h) {
  const {createServer}=await import('vite')
  const dev=await createServer({server:{host:'127.0.0.1',port:5317,strictPort:true,hmr:false},logLevel:'warn',
    optimizeDeps:{include:['three','three/addons/loaders/GLTFLoader.js']}})
  try{await dev.listen();await browserCheck('http://127.0.0.1:5317/'+page,check,w,h)}
  finally{await dev.close()}
}
