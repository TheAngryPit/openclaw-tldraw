import type {ControlUiHost} from 'openclaw/plugin-sdk/control-ui'

export type BoardContext = {
  host: ControlUiHost
  sessionKey: string
  boardId?: string
  canMutate?: boolean
}

export function mountBoard(container: HTMLElement, initial: BoardContext): {
  update(next: BoardContext): void
  dispose(): void
}
