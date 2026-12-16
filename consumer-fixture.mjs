import {copyFileSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs'
import {join} from 'node:path'

export function prepareConsumer(dir,pkg){
  const root=join(dir,'design-review')
  mkdirSync(root)
  const manifest=JSON.parse(readFileSync(join(pkg,'package.json'),'utf8'))
  const entry=manifest.exports['./canvas'].import
  const folder='dist/control-ui'
  mkdirSync(join(root,folder),{recursive:true})
  copyFileSync(join(pkg,entry),join(root,folder,'canvas.js'))
  const example=readFileSync('examples/design-review.mjs','utf8')
  writeFileSync(join(root,folder,'review.js'),example.replace('openclaw-tldraw/canvas','./canvas.js'))
  writeFileSync(join(root,'openclaw.plugin.json'),JSON.stringify({
    id:'design-review',name:'Design review',version:'0.1.0',activation:{onStartup:true},uiCapabilities:['panel','action'],
    controlUi:{entry:'dist/control-ui/review.js'},
    configSchema:{type:'object',properties:{},additionalProperties:false}
  }))
  writeFileSync(join(root,'package.json'),JSON.stringify({name:'design-review',version:'0.1.0',type:'module',openclaw:{extensions:['./index.js']}}))
  writeFileSync(join(root,'index.js'),"export default {id:'design-review',name:'Design review',register(){}}")
  return root
}
