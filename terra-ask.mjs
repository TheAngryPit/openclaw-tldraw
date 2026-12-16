import {spawn} from 'node:child_process'
import {join} from 'node:path'
import assert from 'node:assert/strict'

const model='gpt-6.1-terra'
const log=(...args)=>console.log(new Date().toISOString(),...args)
export async function ask(role,prompt,image){
 const p=spawn(process.execPath,[join(process.env.APPDATA,'npm/node_modules/@openai/codex/bin/codex.js'),'exec',...(image?['--image',image]:[]),'--ephemeral','-m',model,'-s','read-only','-c','model_reasoning_effort="high"','-'],{windowsHide:true})
 let out='',err=''
 p.stdout.on('data',d=>out+=d)
 p.stderr.on('data',d=>err+=d)
 log(role,'start',p.pid)
 p.stdin.end('No tools. Only return compact JSON, no markdown. '+prompt)
 assert.equal(await new Promise(resolve=>p.on('close',resolve)),0)
 assert.match(err,/model: gpt-6\.1-terra\b/)
 log(role,'finished',model)
 return JSON.parse(out.trim())
}
