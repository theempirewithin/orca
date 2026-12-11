import { describe, expect, it, vi } from 'vitest'
import type { AiVaultSession } from '../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import { askBeforeArchivingChat, setArchiveConfirm } from './archive-prompt'
import { groupArchivedChats } from './archived-chats'

function chat(sessionId: string, repoId: string, updatedAt: string, extra = {}): AiVaultSession {
  return {
    id: sessionId,
    title: sessionId,
    cwd: null,
    subagent: null,
    updatedAt,
    modifiedAt: updatedAt,
    structuredSession: { sessionId, workspaceId: `${repoId}::C:/x` },
    ...extra
  } as AiVaultSession
}

const repos = [{ id: 'a', displayName: 'Alpha' }] as Repo[]

describe('groupArchivedChats', () => {
  it('lists only closed Orca chats, newest first, grouped by project', () => {
    const groups = groupArchivedChats(
      [
        chat('old', 'a', '2026-01-01'),
        chat('open', 'a', '2026-01-05'),
        chat('new', 'a', '2026-01-03'),
        chat('elsewhere', 'gone', '2026-01-02', { cwd: '/home/u/beta' }),
        chat('cli-only', 'a', '2026-01-04', { structuredSession: undefined })
      ],
      'open',
      repos,
      'Other'
    )
    expect(groups.map((g) => [g.name, g.chats.map((c) => c.id)])).toEqual([
      ['Alpha', ['new', 'old']],
      ['beta', ['elsewhere']]
    ])
  })
})

describe('askBeforeArchivingChat', () => {
  it('closes only after the user agrees', async () => {
    const proceed = vi.fn()
    const cancel = vi.fn()
    setArchiveConfirm(() => Promise.resolve(false))
    askBeforeArchivingChat(proceed, cancel)
    await Promise.resolve()
    expect(proceed).not.toHaveBeenCalled()
    expect(cancel).toHaveBeenCalled()

    setArchiveConfirm(() => Promise.resolve(true))
    askBeforeArchivingChat(proceed)
    await Promise.resolve()
    expect(proceed).toHaveBeenCalled()
    setArchiveConfirm(null)
  })
})
