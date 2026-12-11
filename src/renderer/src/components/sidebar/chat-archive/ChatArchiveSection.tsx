// TEW fork: collapsed "Archive" list at the bottom of the left sidebar.
import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { ChevronRight, Trash2 } from 'lucide-react'
import { useAppStore } from '@/store'
import { useUserManagedRepos } from '@/store/repos/user-managed-repos'
import { useTranslate } from '@/i18n/use-translate'
import { formatUiRelativeTimeFromDate } from '@/i18n/relative-time-format'
import { Collapse } from '@/components/ui/collapse'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { AgentIcon } from '@/components/agent/icons/AgentIcon'
import { cn } from '@/lib/class-names'
import { activateAiVaultStructuredSession } from '@/lib/agent-session/open/activate-ai-vault-structured-session'
import { useDeleteOrcaChat } from '@/lib/agent-session/chat-deletion/orca-chat-delete'
import type { AiVaultSession } from '../../../../../shared/ai-vault/contracts/ai-vault-types'
import type { TerminalAgent } from '../../../../../shared/agent-status/identity/terminal-agent'
import { ALL_EXECUTION_HOSTS_SCOPE } from '../../../../../shared/execution-host/execution-host'
import { asksBeforeClosingChat, setAsksBeforeClosingChat } from './archive-prompt'
import { groupArchivedChats, openChatIdsKey } from './archived-chats'

/** Counts every agent transcript on the machine, not only Orca chats. */
const SCAN_LIMIT = 1000

const ROW_FOCUS =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-worktree-sidebar-ring'

export const ChatArchiveSection = React.memo(function ChatArchiveSection() {
  const t = useTranslate()
  // Own language subscription: this memo boundary would otherwise keep the boot language.
  useTranslation()
  const listId = useId()
  const repos = useUserManagedRepos()
  const deleteChat = useDeleteOrcaChat()
  const [expanded, setExpanded] = useState(false)
  const [sessions, setSessions] = useState<AiVaultSession[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [ask, setAsk] = useState(true)
  const latestRequest = useRef(0)
  // Why: this selector reruns on every store write; skip it while the list is collapsed.
  const openKey = useAppStore((s) => (expanded ? openChatIdsKey(s.unifiedTabsByWorktree) : ''))

  const load = useCallback(async () => {
    const request = ++latestRequest.current
    setFailed(false)
    try {
      const result = await window.api.aiVault.listSessions({
        limit: SCAN_LIMIT,
        executionHostScope: ALL_EXECUTION_HOSTS_SCOPE,
        force: true,
        requestToken: `tew-chat-archive-${Date.now()}-${request}`
      })
      if (request === latestRequest.current && !result.unchanged) {
        setSessions(result.sessions)
      }
    } catch {
      if (request === latestRequest.current) {
        setFailed(true)
      }
    }
  }, [])

  useEffect(() => {
    if (expanded) {
      void load()
    }
  }, [expanded, load])

  // Closed chats are filtered in below; only one the scan has not seen yet needs a new scan.
  const previousOpenKey = useRef('')
  useEffect(() => {
    const before = previousOpenKey.current.split('\n').filter(Boolean)
    previousOpenKey.current = openKey
    if (!expanded) {
      return
    }
    // The close dialog's "Don't ask again" can change this while the list is open.
    setAsk(asksBeforeClosingChat())
    const open = new Set(openKey.split('\n'))
    const known = new Set(sessions?.map((row) => row.structuredSession?.sessionId))
    if (sessions && before.some((id) => !open.has(id) && !known.has(id))) {
      void load()
    }
  }, [expanded, openKey, sessions, load])

  const other = t('tew.chatArchive.otherProject', 'Other')
  const groups = useMemo(
    () => groupArchivedChats(sessions ?? [], openKey, repos, other),
    [sessions, openKey, repos, other]
  )

  const remove = async (session: AiVaultSession): Promise<void> => {
    const sessionId = session.structuredSession?.sessionId
    if (!sessionId) {
      return
    }
    const deleted = await deleteChat({
      hostId: session.executionHostId,
      sessionId,
      pairingRevision: session.hostPairingRevision
    })
    if (deleted) {
      setSessions((previous) => previous?.filter((row) => row.id !== session.id) ?? null)
    }
  }

  const status = failed
    ? t('tew.chatArchive.failed', "Couldn't load the archive.")
    : sessions === null
      ? t('tew.chatArchive.loading', 'Loading chats…')
      : groups.length === 0
        ? t('tew.chatArchive.empty', 'Closed chats show up here.')
        : null

  return (
    <section
      data-testid="chat-archive"
      className="max-h-[40vh] overflow-y-auto border-t border-worktree-sidebar-border px-2 py-1 scrollbar-sleek"
    >
      <button
        type="button"
        aria-expanded={expanded}
        aria-controls={listId}
        onClick={() => setExpanded((value) => !value)}
        className={cn(
          'flex h-7 w-full min-w-0 items-center gap-1.5 rounded-md px-1.5 text-left text-[11px] leading-none text-muted-foreground transition-colors hover:bg-worktree-sidebar-accent hover:text-worktree-sidebar-accent-foreground',
          ROW_FOCUS
        )}
      >
        <span className="min-w-0 truncate">{t('tew.chatArchive.title', 'Archive')}</span>
        <ChevronRight
          className={cn(
            'size-3 shrink-0 transition-transform motion-reduce:transition-none',
            expanded && 'rotate-90'
          )}
          aria-hidden="true"
        />
      </button>
      <Collapse open={expanded} id={listId}>
        <div className="flex flex-col pb-1">
          {status ? (
            <div
              role="status"
              className="flex min-h-7 items-center gap-1.5 px-1.5 text-[11px] text-muted-foreground"
            >
              <span className="min-w-0 flex-1">{status}</span>
              {failed ? (
                <Button type="button" variant="ghost" size="xs" onClick={() => void load()}>
                  {t('tew.chatArchive.retry', 'Retry')}
                </Button>
              ) : null}
            </div>
          ) : null}
          {groups.map((group) => (
            <div key={group.name}>
              <h4 className="truncate px-1.5 pb-0.5 pt-2 text-[11px] font-medium leading-4 text-muted-foreground">
                {group.name}
              </h4>
              <ul className="flex flex-col" aria-label={group.name}>
                {group.chats.map((session) => (
                  <li
                    key={session.id}
                    className="group/archived-chat flex h-7 min-w-0 items-center rounded-md pr-0.5 transition-colors hover:bg-worktree-sidebar-accent focus-within:bg-worktree-sidebar-accent"
                  >
                    <button
                      type="button"
                      title={session.title}
                      onClick={() => void activateAiVaultStructuredSession(session)}
                      className={cn(
                        'flex h-full min-w-0 flex-1 items-center gap-1.5 rounded-md pl-1.5 text-left',
                        ROW_FOCUS
                      )}
                    >
                      <AgentIcon agent={session.agent as TerminalAgent} size={12} />
                      <span className="min-w-0 flex-1 truncate text-[13px] leading-4">
                        {session.title}
                      </span>
                      <span className="shrink-0 text-[10px] leading-none text-muted-foreground can-hover:group-hover/archived-chat:hidden">
                        {formatUiRelativeTimeFromDate(session.updatedAt ?? session.modifiedAt)}
                      </span>
                    </button>
                    {/* Revealed on row hover; focus-within keeps it visible for keyboard users. */}
                    <span className="flex shrink-0 can-hover:w-0 can-hover:overflow-hidden can-hover:group-hover/archived-chat:w-auto focus-within:w-auto">
                      <Button
                        type="button"
                        variant="ghost"
                        size="icon-xs"
                        aria-label={t('tew.chatArchive.delete', 'Delete {{name}} permanently', {
                          name: session.title
                        })}
                        title={t('tew.chatArchive.deleteTitle', 'Delete permanently')}
                        onClick={() => void remove(session)}
                      >
                        <Trash2 className="size-3" aria-hidden="true" />
                      </Button>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
          <label className="mt-1 flex h-7 cursor-pointer items-center gap-1.5 px-1.5 text-[11px] text-muted-foreground">
            <Checkbox
              checked={ask}
              onCheckedChange={(checked) => {
                setAsk(checked === true)
                setAsksBeforeClosingChat(checked === true)
              }}
            />
            {t('tew.chatArchive.askToggle', 'Ask before closing a chat')}
          </label>
        </div>
      </Collapse>
    </section>
  )
})
