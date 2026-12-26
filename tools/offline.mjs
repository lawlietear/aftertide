import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {createHash} from 'node:crypto'
const licenses=await Promise.all(['node_modules/three/LICENSE','art/fonts/OFL.txt','art/fonts/AtkinsonHyperlegibleNext-OFL.txt','art/fonts/oxanium-OFL.txt'].map(p=>readFile(p,'utf8')))
if(process.argv.includes('--web')){
  await writeFile('docs/credits.txt',licenses.join('\n'))
  await writeFile('docs/.nojekyll','')
  console.log('Web distribution in docs')
  process.exit(0)
}
const read=file=>readFile('dist/'+file,'utf8')
const page=await read('index.html')
const script=/<script type="module"[^>]*src="([^"]+)"><\/script>/
const styles=/<link rel="stylesheet"[^>]*href="([^"]+)">/
const js=await read(page.match(script)[1]),css=await read(page.match(styles)[1])
const html=page.replace(script,'').replace(styles,()=>'<style>'+css+'</style>')
 .replace('</body>',()=>'<script type="module">'+js.replaceAll('</script','<\\/script')+'</script></body>')
 .replace('</head>',()=>'<!--\n'+licenses.join('\n').replaceAll('--','—')+'\n-->\n</head>')
if(html.includes('./assets/'))throw Error('External resource in offline build')
await mkdir('release',{recursive:true})
await writeFile('release/末日潮汐.html',html)
console.log('末日潮汐.html',Buffer.byteLength(html),createHash('sha256').update(html).digest('hex'))
