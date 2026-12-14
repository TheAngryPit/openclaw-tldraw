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
    {url && <div className="oc-login-tip">If you see “Sign in to share”, this editor is signed out. Use Open in tab for private files.</div>}
    {url ? <iframe key={revision} title="tldraw.com editor" referrerPolicy="no-referrer" src={url}/> :
      <form noValidate onSubmit={event=>{
        event.preventDefault()
        const link=String(new FormData(event.currentTarget).get('file')).trim()
        const match=/^https:\/\/(?:www\.)?tldraw\.com\/(f|r|ro|v|s|p)\/([a-zA-Z0-9_-]+)\/?(?:[?#].*)?$/.exec(link)
        if (!match) return setError(link ? 'Use a tldraw.com file link, such as https://www.tldraw.com/f/…' : 'Paste a file link first or open the editor below.')
        setError('')
        setUrl('https://www.tldraw.com/'+match[1]+'/'+match[2])
      }}>
        <h2>Open a tldraw.com file</h2>
        <p>Copy a file link from tldraw.com. Published files and snapshots are read-only. Agents stay on the local board.</p>
        <label>File link<input name="file" type="url" placeholder="https://www.tldraw.com/f/…" required autoComplete="off" onChange={()=>setError('')}/></label>
        {error && <p role="alert">{error}</p>}
        <button>Open file</button>
        <button type="button" onClick={()=>{setError('');setUrl('https://www.tldraw.com/')}}>Open tldraw.com</button>
      </form>}
  </section>
}
