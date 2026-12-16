import type {ControlUiHost,ControlUiAgentPickerProps} from 'openclaw/plugin-sdk/control-ui'
import {useLayoutEffect,useRef,useState,type ReactNode} from 'react'
import {createPortal} from 'react-dom'

type ControlUiSelectPickerProps=Parameters<ControlUiHost['components']['mountSelectPicker']>[1]
type PickerProps={host:ControlUiHost}&(
  {agent:true}&ControlUiAgentPickerProps | {agent?:false}&ControlUiSelectPickerProps
)

export function Picker({host,...props}:PickerProps){
  const node=useRef<HTMLSpanElement>(null)
  const handle=useRef<{update:(next:ControlUiSelectPickerProps)=>void,dispose:()=>void}|null>(null)
  const {agent}=props
  useLayoutEffect(()=>{
    const mounted=props.agent
      ?host.components.mountAgentPicker(node.current!,props)
      :host.components.mountSelectPicker(node.current!,props)
    handle.current=mounted
    return ()=>{handle.current=null;mounted.dispose()}
  },[host,agent])
  useLayoutEffect(()=>handle.current?.update(props))
  return <span className="oc-picker" data-picker={props.accessibleLabel} ref={node}/>
}

export function BoardDialog({host,label,trigger,close,children}:{
  host:ControlUiHost,label:string,trigger:HTMLButtonElement|null,close:()=>void,children:ReactNode
}){
  const anchor=useRef<HTMLSpanElement>(null)
  const [content]=useState(()=>document.createElement('div'))
  const cancel=useRef(close)
  cancel.current=close
  useLayoutEffect(()=>{
    const modal=host.components.mountDialog(anchor.current!,{
      label,content,returnFocusTarget:trigger,onCancel:()=>cancel.current()
    })
    return ()=>modal.dispose()
  },[host,label,content,trigger])
  return <><span ref={anchor} style={{display:'contents'}}/>{createPortal(children,content)}</>
}

export function showConfirmation(host:ControlUiHost,message:string,fallback:(message:string)=>void){
  const ui:ControlUiHost['ui']&{showToast?:(toast:{message:string,severity:'info',placement:'action'})=>void}=host.ui
  if(ui.showToast)ui.showToast({message,severity:'info',placement:'action'})
  else fallback(message)
}
