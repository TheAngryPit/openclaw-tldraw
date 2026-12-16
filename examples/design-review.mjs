import {mountBoard,registerBoardComponent} from 'openclaw-tldraw/canvas'

export default {
  id:'design-review',
  activate(host){
    const unregister=registerBoardComponent({
      id:'design-review/status',label:'Review card',version:1,initial:false,
      validate:value=>typeof value==='boolean',
      describe:approved=>approved?'Design approved':'Review pending',
      render(container,{state,readOnly,update}){
        container.style.cssText='height:100%;display:grid;place-content:center;gap:12px;text-align:center;font:600 16px system-ui'
        const title=document.createElement('span')
        title.textContent=state?'Design approved':'Review pending'
        container.append(title)
        if(readOnly)return
        const button=document.createElement('button')
        button.style.cssText='pointer-events:auto;background:var(--accent,#3455cf);color:var(--accent-foreground,white);border:none;border-radius:8px;padding:8px 16px;cursor:pointer'
        button.textContent=state?'Reopen review':'Approve design'
        button.onpointerdown=e=>e.stopPropagation()
        button.onclick=()=>update(current=>!current)
        container.append(button)
      }
    })
    const panel=host.ui.registerPanel({
      id:'review',label:'Design review',icon:'pencil',
      mount(container,context){
        const stack=document.createElement('section')
        stack.style.cssText='display:flex;flex-direction:column;flex:1;min-width:0;height:100%'
        const title=document.createElement('h3')
        title.style.cssText='margin:12px 16px;font:inherit;font-weight:600'
        title.textContent='Shared design preview'
        const preview=document.createElement('div')
        preview.style.cssText='flex:1;min-height:320px'
        stack.append(title,preview)
        container.replaceChildren(stack)
        const options=next=>({host:next.host,sessionKey:next.props.sessionKey})
        const board=mountBoard(preview,options(context))
        return {
          update(next){board.update(options(next))},
          dispose(){board.dispose();container.replaceChildren()}
        }
      }
    })
    const action=host.ui.registerAction({
      id:'open',label:'Design review',placement:'composer',icon:'pencil',
      run:({sessionKey})=>host.ui.openPanel('review',{sessionKey})
    })
    return ()=>{action();panel();unregister()}
  }
}
