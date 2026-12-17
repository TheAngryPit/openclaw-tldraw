import {gzipSync} from 'node:zlib'
import { build } from 'esbuild'
import { cp, copyFile, readFile, readdir, rename, mkdir, writeFile } from 'node:fs/promises'
import { basename } from 'node:path'

const fonts = 'node_modules/@tldraw/assets/fonts'
const options = {
  entryPoints: { index:'panel.tsx', resources:'assets.ts', fonts:'split-fonts' },
  outdir:'dist/control-ui', chunkNames:'chunk-[hash]', splitting:true, bundle:true, write:false,
  format:'esm', minify:true, jsx:'automatic', target:'es2022',
  define: { 'process.env.NODE_ENV': '"production"' },
  loader: { '.png':'dataurl', '.woff2':'dataurl' },
  plugins: [{ name:'local-assets', setup(builder) {
    builder.onResolve({filter:/mermaid\.core\/.*\.mjs$/},args=>{
      if(args.kind==='dynamic-import' && args.importer.endsWith('mermaid.core.mjs') &&
        !/\/(flowDiagram|stateDiagram|sequenceDiagram|mindmap-definition)-/.test(args.path))
        return {path:'unsupported',namespace:'unused-diagrams'}
    })
    builder.onLoad({filter:/.*/,namespace:'unused-diagrams'},()=>({contents:'export const diagram=undefined'}))
    builder.onResolve({filter:/^split-fonts$/},()=>({path:'fonts', namespace:'local'}))
    builder.onLoad({filter:/.*/,namespace:'local'},async()=>({
      resolveDir:process.cwd(),
      contents:(await readdir(fonts)).filter(f=>f.endsWith('.woff2')).map((f,i)=>
        'export {default as font'+i+'} from "./'+fonts+'/'+f+'"').join('\n')
    }))
    builder.onLoad({filter:/\.svg$/}, async ({path})=>({
      contents:'export default "data:image/svg+xml;base64,'+(await readFile(path)).toString('base64')+'"'
    }))
    builder.onLoad({filter:/translations[\\/].*\.json$/},async ({path})=>({
      contents:`import {gunzipSync,strFromU8} from 'fflate'
      const bytes=Uint8Array.from(atob("${gzipSync(await readFile(path)).toString('base64')}"),c=>c.charCodeAt(0))
      export default 'data:application/json;charset=utf-8,'+encodeURIComponent(strFromU8(gunzipSync(bytes)))`,loader:'js'
    }))
  }}],
}
const result=await build(options)
await build({...options,entryPoints:['worker.tsx'],outdir:'release',format:'iife',splitting:false,write:true})
const files = result.outputFiles.filter(f=>!['resources.js','fonts.js'].includes(basename(f.path)))
if(files.some(f=>f.contents.length>4194304)||files.reduce((n,f)=>n+f.contents.length,0)>8388608)
  throw Error('OpenClaw native module size exceeded: '+files.reduce((n,f)=>n+f.contents.length,0))
console.log('Native UI bytes',files.reduce((n,f)=>n+f.contents.length,0))
async function writeUi(folder){
  await mkdir(folder,{recursive:true})
  const current=new Set(files.map(f=>basename(f.path)))
  for(const f of files)await writeFile(folder+'/'+basename(f.path),f.contents)
  for(const entry of await readdir(folder,{withFileTypes:true})){
    if(!entry.isFile()||!/^chunk-[A-Z0-9]{8}\.js$/.test(entry.name)||current.has(entry.name))continue
    await mkdir('dist/retired',{recursive:true})
    await rename(folder+'/'+entry.name,'dist/retired/'+entry.name)
  }
}
await writeUi('dist/control-ui')

await build({entryPoints:['index.mjs'],platform:'node',format:'cjs',define:{'import.meta.url':'undefined'},external:['openclaw/plugin-sdk/*'],bundle:true,outfile:'dist/server.cjs'})
const pkg=JSON.parse(await readFile('package.json','utf8'))
await mkdir('release/skills/tldraw',{recursive:true})
await copyFile('skills/tldraw/SKILL.md','release/skills/tldraw/SKILL.md')
await writeUi('release/dist/control-ui')

for(const folder of ['dist','release'])await cp('examples/mare/images',folder+'/examples/mare/images',{recursive:true})
await writeFile('release/server.cjs',await readFile('dist/server.cjs'))
await writeFile('release/README.md',await readFile('README.md'))
await writeFile('release/package.json', JSON.stringify({
  name:pkg.name,version:pkg.version,description:pkg.description,
  type:'module',exports:{...pkg.exports,'.':'./server.cjs'},main:'server.cjs',dependencies:{playwright:pkg.devDependencies.playwright},openclaw:{extensions:['./server.cjs']}
},null,2))
await writeFile('release/openclaw.plugin.json',(await readFile('openclaw.plugin.json','utf8')))

for(const file of ['toolkit.mjs','toolkit.d.mts','canvas.mjs','canvas.d.mts'])await copyFile(file,'release/'+file)
