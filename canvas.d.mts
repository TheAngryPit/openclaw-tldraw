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

export type ComponentDefinition<State> = {
  id: string
  label: string
  version: number
  initial: State
  validate(value: unknown): value is State
  migrate?(previous: unknown, fromVersion: number): State
  describe(state: State): string
  render(container: HTMLElement, context: {
    state: State
    readOnly: boolean
    update(change: (current: State) => State): void
  }): void | (() => void)
}
export function registerBoardComponent<State>(definition: ComponentDefinition<State>): () => void
