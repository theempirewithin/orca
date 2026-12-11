// TEW fork: asks before a chat tab is closed. Closing only archives; the chat is not deleted.
import { translate } from '@/i18n/i18n'
import type { ConfirmationDialogOptions } from '@/components/dismiss/confirmation/confirmation-dialog-context'

const ASK_KEY = 'tew.chatArchive.askBeforeClose'

type Confirm = (options: ConfirmationDialogOptions) => Promise<boolean>

let confirm: Confirm | null = null

/** The close commands are not React code, so the dialog is handed to them from inside the tree. */
export function setArchiveConfirm(next: Confirm | null): void {
  confirm = next
}

export function asksBeforeClosingChat(): boolean {
  return globalThis.localStorage?.getItem(ASK_KEY) !== 'off'
}

export function setAsksBeforeClosingChat(ask: boolean): void {
  if (ask) {
    globalThis.localStorage?.removeItem(ASK_KEY)
  } else {
    globalThis.localStorage?.setItem(ASK_KEY, 'off')
  }
}

/** Runs `proceed` at once when nothing is to be asked, else after the user agrees. */
export function askBeforeArchivingChat(proceed: () => void, cancel?: () => void): void {
  if (!confirm || !asksBeforeClosingChat()) {
    proceed()
    return
  }
  void confirm({
    title: translate('tew.chatArchive.closeTitle', 'Close this chat?'),
    description: translate(
      'tew.chatArchive.closeDescription',
      'It moves to the Archive at the bottom of the sidebar. Nothing is deleted.'
    ),
    confirmLabel: translate('tew.chatArchive.closeAction', 'Move to Archive'),
    initialFocus: 'confirm',
    dontAskAgain: { onConfirmed: () => setAsksBeforeClosingChat(false) }
  }).then((agreed) => (agreed ? proceed() : cancel?.()))
}
