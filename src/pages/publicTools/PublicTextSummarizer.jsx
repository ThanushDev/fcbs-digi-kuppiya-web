import { useState } from 'react'
import { Sparkles, Wand2, Copy, Download, Brain } from 'lucide-react'

const MODES = [
  { value: 'summarize', label: 'Summarize', icon: Brain, desc: 'Condense into key points' },
  { value: 'paraphrase', label: 'Paraphrase', icon: Wand2, desc: 'Rewrite in your own words' },
]

export default function PublicTextSummarizer() {
  const [input, setInput] = useState('')
  const [mode, setMode] = useState('summarize')
  const [output, setOutput] = useState('')
  const [isGenerating, setIsGenerating] = useState(false)
  const [error, setError] = useState(null)

  const handleGenerate = async () => {
    if (!input.trim()) { setError('Please enter some text first.'); return }
    if (input.length > 8000) { setError('Text is too long (max 8,000 characters).'); return }
    setIsGenerating(true); setError(null); setOutput('')
    try {
      const res = await fetch('/api/public-ai', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ tool: 'ai-summarizer', text: input }) })
      const data = await res.json()
      if (!res.ok || !data.ok) throw new Error(data.error || 'Failed to process text')
      setOutput((data.result || '').trim())
    } catch (err) {
      setError(err.message || 'Failed to process text. Please try again.')
    } finally {
      setIsGenerating(false)
    }
  }

  const copyOutput = () => { if (output) navigator.clipboard.writeText(output) }
  const downloadOutput = () => {
    if (!output) return
    const blob = new Blob([output], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url; link.download = `${mode}-result.txt`; link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-lg font-bold text-fg mb-1">AI Summarizer & Paraphraser</h2>
        <p className="text-sm text-muted">Summarize notes or rewrite paragraphs with AI.</p>
      </div>
      {error && <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>}
      <div className="glass rounded-2xl border border-line p-5 space-y-5">
        <div className="flex gap-2">
          {MODES.map((m) => {
            const Icon = m.icon
            return (
              <button key={m.value} onClick={() => setMode(m.value)} className={`flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-bold border transition ${mode === m.value ? 'bg-mint text-ink border-mint' : 'bg-ink-2 border-line text-muted hover:border-mint/40'}`}>
                <Icon className="w-4 h-4" /> {m.label}
              </button>
            )
          })}
        </div>
        <div className="space-y-2">
          <label className="text-xs font-bold text-muted uppercase">Input text</label>
          <textarea value={input} onChange={(e) => setInput(e.target.value)} placeholder="Paste your notes, essay, or paragraph here…" rows={8} className="w-full rounded-xl border border-line bg-ink-2 px-4 py-3 text-sm text-fg outline-none focus:ring-1 focus:ring-mint font-mono text-[13px] leading-relaxed resize-y" />
          <p className="text-[10px] text-muted">{input.length} / 8,000 characters</p>
        </div>
        <div className="pt-2">
          <button onClick={handleGenerate} disabled={isGenerating || !input.trim()} className="w-full sm:w-auto px-6 py-3 rounded-xl bg-mint text-ink font-bold text-sm uppercase tracking-wider hover:bg-mint-soft disabled:opacity-50 disabled:cursor-not-allowed transition shadow-md">
            {isGenerating ? 'Processing…' : 'Generate'}
          </button>
        </div>
      </div>
      {output && (
        <div className="glass rounded-2xl border border-line p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-fg uppercase tracking-wider">Result</h3>
            <div className="flex gap-2">
              <button onClick={copyOutput} className="px-3 py-1.5 rounded-lg border border-line bg-ink-2 text-xs font-bold text-fg hover:bg-ink transition" title="Copy"><Copy className="w-3 h-3" /></button>
              <button onClick={downloadOutput} className="px-3 py-1.5 rounded-xl bg-mint text-ink text-xs font-bold hover:bg-mint-soft transition" title="Download .txt"><Download className="w-3 h-3" /></button>
            </div>
          </div>
          <div className="rounded-lg border border-line bg-ink-2 p-4 text-sm text-fg leading-relaxed whitespace-pre-wrap break-words">{output}</div>
        </div>
      )}
    </div>
  )
}
