import {mountBoard} from 'openclaw-tldraw/canvas'

export default {
  id:'design-review',
  activate(host){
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
    return ()=>{action();panel()}
  }
}
