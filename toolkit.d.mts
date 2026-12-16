export const boardPattern:string
export function boardRef(boardId?:string):{boardId:string}
export function dashboardBoard(name:string,boardId?:string):{action:'widget_put',name:string,pluginKind:'tldraw:canvas',props:{boardId:string}}
export function workflow(shapes:Array<{type:string,id:string,text:string,links:Array<{end:string,id:string}>}>):Array<{step:number,label:string,after:number[]}>
export function prototypeScreens<T extends {type:string,id:string,parent:string}>(shapes:T[]):{version:1,screens:T[]}
export function workboardDraft(items:Array<{text:string,completed:boolean}>):string
export const templateNames:readonly ['checklist','research','flow','retro']
export function diagram(name:typeof templateNames[number]):Array<{op:'geo',text:string,x:number,y:number,as?:string,w?:number,h?:number,color?:string,geo?:string,fill?:string}|{op:'arrow',from:string,to:string}>
