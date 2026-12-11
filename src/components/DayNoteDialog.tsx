import { useState } from 'react'
import { NOTE_MAX } from '../utils/dayNote'

interface Props {
  title: string
  note: string
  onSave: (text: string) => void
  onCancel: () => void
}

export default function DayNoteDialog({ title, note, onSave, onCancel }: Props) {
  const [text, setText] = useState(note)
  return (
    <div
      className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center px-4"
      onClick={e => {
        if (e.target === e.currentTarget) onCancel()
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="day-note-title"
        tabIndex={-1}
        onKeyDown={e => {
          if (e.key === 'Escape') {
            e.preventDefault()
            e.stopPropagation()
            onCancel()
          }
        }}
        className="bg-canvas border border-surface-elevated rounded-xl p-6 w-full max-w-sm flex flex-col gap-3"
      >
        <h3 id="day-note-title" className="text-white text-lg font-semibold">
          {title}
        </h3>
        <label htmlFor="day-note" className="block text-labels text-xs">
          Note
        </label>
        <textarea
          id="day-note"
          rows={4}
          maxLength={NOTE_MAX}
          autoFocus
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="What did you work on?"
          className="w-full bg-transparent border border-surface-elevated rounded px-2 py-1.5 text-sm text-white placeholder:text-labels resize-none focus:outline-none focus:border-gold-solid transition-colors"
        />
        <p className="text-labels text-xs text-right">
          {text.length}/{NOTE_MAX}
        </p>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="flex-1 px-4 py-2 rounded-lg border border-surface-elevated text-labels text-sm hover:text-white transition-colors"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onSave(text)}
            className="flex-1 px-4 py-2 rounded-lg bg-gold-solid text-deep-text text-sm font-semibold hover:bg-gold-highlight transition-colors"
          >
            Save
          </button>
        </div>
      </div>
    </div>
  )
}
