// TEW fork: see archive-prompt.ts.
import { useEffect } from 'react'
import { useConfirmationDialog } from '@/components/dismiss/confirmation/confirmation-dialog-context'
import { setArchiveConfirm } from './archive-prompt'

export function ArchivePromptBridge(): null {
  const confirm = useConfirmationDialog()
  useEffect(() => {
    setArchiveConfirm(confirm)
    return () => setArchiveConfirm(null)
  }, [confirm])
  return null
}
