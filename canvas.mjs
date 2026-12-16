const tag='openclaw-tldraw-canvas-v1'

export function mountBoard(container,initial){
  let current=initial
  let view
  let disposed=false
  function mount(provider){
    if(!disposed)view=provider.mount(container,current)
  }
  const registry=container.ownerDocument.defaultView.customElements
  const provider=registry.get(tag)
  if(provider)mount(provider)
  else{
    container.textContent='Waiting for the tldraw plugin. Check that Whiteboard is enabled.'
    registry.whenDefined(tag).then(mount)
  }
  return {
    update(next){
      if(disposed)return
      current=next
      view?.update(next)
    },
    dispose(){
      if(disposed)return
      disposed=true
      current=undefined
      if(view)view.dispose()
      else container.replaceChildren()
    }
  }
}

export function registerBoardComponent(definition){
  const registry=window.customElements
  const provider=registry.get(tag)
  let active=true
  let remove
  function register(api){
    if(active)remove=api.registerComponent(definition)
  }
  if(provider)register(provider)
  else registry.whenDefined(tag).then(register)
  return ()=>{
    if(!active)return
    active=false
    remove?.()
  }
}
