import { useState } from 'react'
import { Quote, Link, Book, FileText, Copy, Download } from 'lucide-react'

const STYLES = [
  { value: 'apa', label: 'APA' },
  { value: 'ieee', label: 'IEEE' },
  { value: 'mla', label: 'MLA' },
  { value: 'harvard', label: 'Harvard' },
]
const SOURCE_TYPES = [
  { value: 'website', label: 'Website / Webpage', icon: Link },
  { value: 'book', label: 'Book', icon: Book },
  { value: 'article', label: 'Journal / Article', icon: FileText },
]

export default function PublicCitationGenerator() {
  const [form, setForm] = useState({ sourceType: 'website', style: 'apa', title: '', authors: '', year: '', publisher: '', url: '', accessDate: '' })
  const [citation, setCitation] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)

  const sourceConfig = SOURCE_TYPES.find((s) => s.value === form.sourceType)

  const handleGenerate = async () => {
    if (!form.title.trim()) { setError('Please enter a title.'); return }
    setIsGenerating(true); setError(null); setCitation('')
    try {
      const styleName = STYLES.find((s) => s.value === form.style)?.label || form.style
      const sourceLabel = sourceConfig?.label || form.sourceType
      const text = `Style: ${styleName}\nSource type: ${sourceLabel}\nTitle: ${form.title}\nAuthor(s): ${form.authors || 'Not provided'}\nYear: ${form.year || 'Not provided'}\nPublisher/Website: ${form.publisher || 'Not provided'}\nURL: ${form.url || 'Not provided'}\nAccess date: ${form.accessDate || new Date().toISOString().split('T')[0]}`
      const res = await fetch('/api/public-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: 'citation-generator', text }) })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to generate citation')
      setCitation((data.result || '').trim())
    } catch (err) {
      setError(err.message || 'Failed to generate citation. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const copyCitation = () => { if (citation) navigator.clipboard.writeText(citation) }
  const downloadCitation = () => {
    if (!citation) return
    const blob = new Blob([citation], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = `citation-${form.style}.txt`; link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg mb-1">AI Citation Generator</h2>
        <p className="text-sm text-muted">Generate APA, IEEE, MLA, or Harvard citations with AI.</p>
        <p className="mt-2 text-xs text-muted">Your files are processed in your browser and are never uploaded.</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      <div className="glass rounded-2xl border border-line p-5 space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Citation style</label>
            <select value={form.style} onChange={(e) => setForm({ ...form, style: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint">
              {STYLES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Source type</label>
            <select value={form.sourceType} onChange={(e) => setForm({ ...form, sourceType: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint">
              {SOURCE_TYPES.map((s) => <option key={s.value} value={s.value}>{s.label}</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="col-span-2">
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Title *</label>
            <input type="text" placeholder="e.g. The Impact of Climate Change on Coastal Cities" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Author(s)</label>
            <input type="text" placeholder="e.g. John Doe, Jane Smith" value={form.authors} onChange={(e) => setForm({ ...form, authors: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Year</label>
            <input type="number" min={1000} max={2100} placeholder={new Date().getFullYear()} value={form.year} onChange={(e) => setForm({ ...form, year: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint" />
          </div>
          <div className="col-span-2">
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Publisher / Website</label>
            <input type="text" placeholder="e.g. Oxford University Press" value={form.publisher} onChange={(e) => setForm({ ...form, publisher: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">URL</label>
            <input type="url" placeholder="https://example.com/article" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint" />
          </div>
          <div>
            <label className="block text-xs font-bold text-muted uppercase mb-1.5">Access date</label>
            <input type="date" value={form.accessDate || new Date().toISOString().split('T')[0]} onChange={(e) => setForm({ ...form, accessDate: e.target.value })} className="w-full rounded-lg border border-line bg-ink-2 px-3 py-2 text-sm text-fg outline-none focus:ring-1 focus:ring-mint" />
          </div>
        </div>
        <div className="pt-2">
          <button onClick={handleGenerate} disabled={isGenerating || !form.title.trim()} className="w-full sm:w-auto px-6 py-3 rounded-xl bg-mint text-ink font-bold text-sm uppercase tracking-wider hover:bg-mint-soft disabled:opacity-50 disabled:cursor-not-allowed transition shadow-md">
            {isGenerating ? 'Generating…' : 'Generate Citation'}
          </button>
        </div>
      </div>
      {citation && (
        <div className="glass rounded-2xl border border-line p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-fg uppercase tracking-wider">Generated Citation</h3>
            <div className="flex gap-2">
              <button onClick={copyCitation} className="px-3 py-1.5 rounded-lg border border-line bg-ink-2 text-xs font-bold text-fg hover:bg-ink transition" title="Copy"><Copy className="w-3 h-3" /></button>
              <button onClick={downloadCitation} className="px-3 py-1.5 rounded-xl bg-mint text-ink text-xs font-bold hover:bg-mint-soft transition" title="Download .txt"><Download className="w-3 h-3" /></button>
            </div>
          </div>
          <div className="rounded-lg border border-line bg-ink-2 p-4 text-sm text-fg italic leading-relaxed whitespace-pre-wrap break-words">{citation}</div>
        </div>
      )}
    </div>
  )
}
