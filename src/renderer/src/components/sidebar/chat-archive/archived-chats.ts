// TEW fork: the archive is every Orca chat that has no open tab, grouped by project.
import type { AiVaultSession } from '../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { Repo } from '../../../../../shared/repository/repo-types'
import type { Tab } from '../../../../../shared/workspace-layout/tab-groups/tab-types'
import { getRepoIdFromWorktreeId } from '../../../../../shared/worktree/id'

export type ArchivedChatGroup = { name: string; chats: AiVaultSession[] }

/** One string, so a store subscription re-renders only when a chat is opened or closed. */
export function openChatIdsKey(tabsByWorktree: Record<string, Tab[]>): string {
  return Object.values(tabsByWorktree)
    .flatMap((tabs) =>
      tabs.filter((tab) => tab.contentType === 'agent-session').map((tab) => tab.entityId)
    )
    .sort()
    .join('\n')
}

function projectName(session: AiVaultSession, repos: readonly Repo[], other: string): string {
  const repoId = getRepoIdFromWorktreeId(session.structuredSession?.workspaceId ?? '')
  const repo = repos.find((candidate) => candidate.id === repoId)
  return repo?.displayName ?? session.cwd?.split(/[\\/]/).findLast(Boolean) ?? other
}

function lastUsed(session: AiVaultSession): string {
  return session.updatedAt ?? session.modifiedAt
}

/** Newest chat first; projects in the order of their newest chat. */
export function groupArchivedChats(
  sessions: readonly AiVaultSession[],
  openKey: string,
  repos: readonly Repo[],
  other: string
): ArchivedChatGroup[] {
  const open = new Set(openKey.split('\n'))
  const groups = new Map<string, AiVaultSession[]>()
  const closed = sessions
    .filter(
      (session) =>
        session.structuredSession &&
        !session.subagent &&
        !open.has(session.structuredSession.sessionId)
    )
    .sort((a, b) => lastUsed(b).localeCompare(lastUsed(a)))
  for (const session of closed) {
    const name = projectName(session, repos, other)
    groups.set(name, [...(groups.get(name) ?? []), session])
  }
  return [...groups].map(([name, chats]) => ({ name, chats }))
}
