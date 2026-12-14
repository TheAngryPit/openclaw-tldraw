import {getTlsyncProtocolVersion} from '@tldraw/sync-core'
import {createTLSchema} from '@tldraw/tlschema'
import {mkdirSync,writeFileSync} from 'node:fs'

mkdirSync('proof',{recursive:true})
writeFileSync('proof/connect.json',JSON.stringify({
  type:'connect',connectRequestId:'guest',lastServerClock:-1,
  protocolVersion:getTlsyncProtocolVersion(),schema:createTLSchema().serialize()
}))
