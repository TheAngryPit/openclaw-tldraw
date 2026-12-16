import {createDeepLinkString,parseDeepLinkString} from 'tldraw'
import {useState} from 'react'

export function HostedBoard({back}:{back:()=>void}) {
  const [url,setUrl]=useState('')
  const [revision,reload]=useState(0)
  const [error,setError]=useState('')
  return <section className="oc-board oc-hosted">
    <header><strong>tldraw.com</strong>
      <a target="_blank" rel="noopener noreferrer" href="https://www.tldraw.com/sign-in">Sign in on tldraw.com ↗</a>
      {url && <a target="_blank" rel="noopener noreferrer" href={url}>Open in tab ↗</a>}
      {url && <button onClick={()=>reload(v=>v+1)}>Reload board</button>}
      <button onClick={back}>Local board</button>
      {url && <button onClick={()=>setUrl('')}>Switch file</button>}
    </header>
    {url && <details className="oc-login-tip" key={url}>
      <summary>Invite someone outside OpenClaw</summary>
      {url.startsWith('https://www.tldraw.com/f/') || url==='https://www.tldraw.com/' ? <>
        <p>In the tldraw.com editor, open <b>Share</b> and enable <b>Anyone with the link</b>.
          Choose <b>Viewer</b> or <b>Editor</b>, then use <b>Copy link</b>. Anyone who receives the link can use that access.</p>
        <p>Turn sharing off in the same menu to withdraw link access. If the editor asks you to sign in, open it in a tab first.</p>
      </> : <p>For live collaboration, open the original editable file on tldraw.com and use its Share menu.</p>}
      <p>Guests only get the hosted file. Your OpenClaw chat, agents and local board stay separate.</p>
    </details>}
    {url ? <iframe key={revision} title="tldraw.com editor" referrerPolicy="no-referrer" src={url}/> :
      <form noValidate onSubmit={event=>{
        event.preventDefault()
        const link=String(new FormData(event.currentTarget).get('file')).trim()
        const match=/^https:\/\/(?:www\.)?tldraw\.com\/(f|r|ro|v|s|p)\/([a-zA-Z0-9_-]+)\/?(?:[?#].*)?$/.exec(link)
        if (!match) return setError(link ? 'Use a tldraw.com file link, such as https://www.tldraw.com/f/…' : 'Paste a file link first or open the editor below.')
        setError('')
        const file=new URL('https://www.tldraw.com/'+match[1]+'/'+match[2])
        const target=new URL(link).searchParams.get('d')
        if(target){
          try{
            file.searchParams.set('d',createDeepLinkString(parseDeepLinkString(target)))
          }catch{
            return setError('Invalid canvas location. Remove the query string to open the file from the start.')
          }
        }
        setUrl(file.href)
      }}>
        <h2>Open a tldraw.com file</h2>
        <p>Paste a link to your file or one shared with you. Links can point to a page, selection or view. Published files and snapshots are read-only. Agents stay on the local board.</p>
        <label>File link<input name="file" type="url" placeholder="https://www.tldraw.com/f/…" required autoComplete="off" onChange={()=>setError('')}/></label>
        {error && <p role="alert">{error}</p>}
        <button>Open file</button>
        <button type="button" onClick={()=>{setError('');setUrl('https://www.tldraw.com/')}}>Open tldraw.com</button>
      </form>}
  </section>
}
