import { useEffect, useId, useRef, useState } from 'react'
import { api } from '../../services/api'

function ResumePdfDialog({ resumeId, jobId, applicationId, fileName, onClose }) {
  const dialogRef = useRef(null)
  const titleId = useId()
  const [attempt, setAttempt] = useState(0)
  const [previewUrl, setPreviewUrl] = useState('')
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog.open) dialog.showModal()
  }, [])

  useEffect(() => {
    const controller = new AbortController()
    let objectUrl

    async function loadPdf() {
      try {
        const file = applicationId
          ? await api.getApplicationResumeFileBlob(jobId, applicationId, controller.signal)
          : await api.getResumeFileBlob(resumeId, controller.signal)
        const header = await file.slice(0, 1024).text()
        if (!header.includes('%PDF-')) throw new Error('Invalid PDF response')

        if (controller.signal.aborted) return
        objectUrl = URL.createObjectURL(file.slice(0, file.size, 'application/pdf'))
        setPreviewUrl(objectUrl)
      } catch {
        if (!controller.signal.aborted) setFailed(true)
      }
    }

    loadPdf()
    return () => {
      controller.abort()
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [resumeId, jobId, applicationId, attempt])

  function retry() {
    setFailed(false)
    setAttempt((previous) => previous + 1)
  }

  return (
    <dialog
      ref={dialogRef}
      onClose={onClose}
      aria-labelledby={titleId}
      className="m-auto w-[calc(100%-2rem)] max-w-5xl rounded-xl bg-surface p-0 text-on-surface shadow-xl backdrop:bg-black/50"
    >
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-outline-variant px-4 py-3">
        <div className="min-w-0">
          <h2 id={titleId} className="text-base font-bold">Resume PDF</h2>
          {fileName && <p className="truncate text-xs text-secondary">{fileName}</p>}
        </div>
        <form method="dialog">
          <button type="submit" className="rounded-lg border border-outline-variant px-3 py-1.5 text-sm font-semibold">
            Close
          </button>
        </form>
      </header>

      {previewUrl ? (
        <iframe src={`${previewUrl}#toolbar=0`} title="Original resume PDF" className="block h-[70dvh] w-full border-0" />
      ) : (
        <div className="flex min-h-48 flex-col items-center justify-center gap-3 p-6 text-center text-sm">
          {failed ? (
            <>
              <p role="alert">We couldn’t open this resume PDF.</p>
              <button type="button" onClick={retry} className="rounded-lg bg-primary px-3 py-2 font-semibold text-on-primary">
                Try again
              </button>
            </>
          ) : (
            <p role="status">Loading resume PDF…</p>
          )}
        </div>
      )}
    </dialog>
  )
}

export default function ResumePdfButton({ resumeId, jobId, applicationId, fileName }) {
  const [open, setOpen] = useState(false)
  const hasFile = Boolean(applicationId ? jobId : resumeId)

  return (
    <>
      <button
        type="button"
        disabled={!hasFile}
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        className="inline-flex items-center gap-1.5 rounded-lg border border-outline-variant px-3 py-1.5 text-xs font-semibold text-primary hover:bg-surface-container-low disabled:opacity-50"
      >
        <span className="material-symbols-outlined text-[16px]" aria-hidden="true">picture_as_pdf</span>
        View resume PDF
      </button>
      {open && (
        <ResumePdfDialog
          resumeId={resumeId}
          jobId={jobId}
          applicationId={applicationId}
          fileName={fileName}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  )
}
