import type { ReleaseNote } from '../utils/releaseNotes'

interface Props {
  notes: readonly ReleaseNote[]
  onClose: () => void
}

export default function WhatsNew({ notes, onClose }: Props) {
  return (
    <div
      className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center px-4"
      onClick={e => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="whats-new-title"
        tabIndex={-1}
        onKeyDown={e => {
          if (e.key === 'Escape') onClose()
        }}
        className="bg-canvas border border-surface-elevated rounded-xl p-6 w-full max-w-sm max-h-[80vh] flex flex-col gap-4"
      >
        <h3 id="whats-new-title" className="text-white text-lg font-semibold">
          What's new in Freelog
        </h3>
        <div className="min-h-0 overflow-y-auto space-y-4">
          {notes.map(note => (
            <div key={note.version}>
              <h4 className="text-gold-solid text-sm font-semibold">Version {note.version}</h4>
              <ul className="list-disc pl-5 space-y-1 text-body-text text-sm">
                {note.items.map(item => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <button
          type="button"
          autoFocus
          onClick={onClose}
          className="w-full px-4 py-2 rounded-lg bg-gold-solid text-deep-text text-sm font-semibold hover:bg-gold-highlight transition-colors"
        >
          Got it
        </button>
      </div>
    </div>
  )
}
