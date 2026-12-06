import React from 'react'
import { motion } from 'framer-motion'
import { useNavigate } from 'react-router-dom'
import { EXTERNAL_TOOLS } from '../../lib/toolConfig.js'
import {
  ArrowUpRight,
  Clock3,
  Combine,
  FileImage,
  FileUser,
  ImageIcon,
  Minimize2,
  QrCode,
  Quote,
  Scissors,
  Sparkles,
  Wand2,
} from 'lucide-react'

const EASE = [0.23, 1, 0.32, 1]

// Public tool routes (no auth, same-tab navigation).
const PUBLIC_ROUTES = {
  'CV Maker': '/tools/cv-maker',
  'QR Generator': '/tools/qr-generator',
  'AI Humanizer': '/tools/ai-humanizer',
  'Merge PDF': '/tools/merge-pdf',
  'Split PDF': '/tools/split-pdf',
  'PDF to Image': '/tools/pdf-to-image',
  'Image to PDF': '/tools/image-to-pdf',
  'Compress PDF': '/tools/compress-pdf',
  'AI Citation Generator': '/tools/citation-generator',
  'Word & Read-Time Counter': '/tools/text-analyzer',
  'AI Summarizer & Paraphraser': '/tools/ai-summarizer',
}

export function ToolsSection() {
  const navigate = useNavigate()

  const handleLaunchFeatured = (name) => {
    // External tools leave the site in the same tab.
    const ext = { 'CV Maker': 'cv-maker', 'QR Generator': 'qr-generator', 'AI Humanizer': 'ai-humanizer' }[name]
    if (ext) {
      const url = EXTERNAL_TOOLS[ext]?.url
      if (url) window.location.assign(url)
      return
    }
    const route = PUBLIC_ROUTES[name]
    if (route) navigate(route)
  }

  const handleOpenUtility = (name) => {
    const route = PUBLIC_ROUTES[name]
    if (route) {
      navigate(route)
    }
  }

  return (
    <section id="tools" className="relative scroll-mt-24 py-24 sm:py-32">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="font-display text-3xl font-bold tracking-[-0.025em] text-fg sm:text-[46px] sm:leading-[1.1]">
            Student tools, <span className="text-gradient">built in.</span>
          </h2>
          <p className="mt-5 text-base leading-relaxed text-muted">
            Stop wasting hours on small tasks. Get it done in clicks...
          </p>
        </div>

        {/* Featured tools */}
        <div className="mt-16 grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {FEATURED.map((t, i) => (
            <motion.article
              key={t.name}
              initial={{ opacity: 0, y: 20 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-60px' }}
              transition={{ duration: 0.3, delay: i * 0.05, ease: EASE }}
              className={`glass glass-lift group relative flex flex-col rounded-3xl p-6 sm:p-7 ${t.ai ? 'glass-ai' : ''}`}
            >
              <div className="h-36 rounded-2xl border border-line bg-ink/50 p-4 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)]">{t.visual}</div>

              <div className="mt-7 flex items-center gap-3">
                <span
                  className={`grid h-10 w-10 place-items-center rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ${
                    t.ai ? 'bg-violet/12 ring-violet/35' : 'bg-cyan/10 ring-cyan/30'
                  }`}
                >
                  <t.icon className={`h-5 w-5 ${t.ai ? 'text-violet-soft' : 'text-cyan-soft'}`} />
                </span>
                <h3 className="font-display text-xl font-bold text-fg">{t.name}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-muted">{t.body}</p>

              <div className="mt-auto flex items-center justify-between gap-3 pt-7">
                <span className="text-xs text-subtle">{t.meta}</span>
                <button
                  onClick={() => handleLaunchFeatured(t.name)}
                  className="bg-brand inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-[13px] font-semibold whitespace-nowrap opacity-100 transition-[opacity,transform] duration-200 ease-out lg:translate-y-1 lg:opacity-0 lg:group-hover:translate-y-0 lg:group-hover:opacity-100 lg:focus-visible:opacity-100"
                >
                  Launch Tool
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </motion.article>
          ))}
        </div>

        {/* Tools Hub */}
        <div className="mt-24 flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h3 className="font-display text-2xl font-bold tracking-tight text-fg sm:text-3xl">Tools Hub</h3>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-muted">
              Eight everyday utilities for slides, readings and assignments - no installs, no watermarks.
            </p>
          </div>
          <span className="text-xs font-medium text-subtle">8 utilities</span>
        </div>

        <ul className="mt-8 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {UTILITIES.map((u, i) => (
            <motion.li
              key={u.name}
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: '-40px' }}
              transition={{ duration: 0.25, delay: (i % 4) * 0.04, ease: EASE }}
            >
              <button
                onClick={() => handleOpenUtility(u.name)}
                className={`glass glass-lift group flex h-full w-full flex-col rounded-2xl p-5 text-left ${u.ai ? 'glass-ai' : ''}`}
              >
                <div className="flex items-start justify-between">
                  <span
                    className={`grid h-11 w-11 place-items-center rounded-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] ring-1 ${
                      u.ai ? 'bg-violet/12 ring-violet/35' : 'bg-cyan/10 ring-cyan/30'
                    }`}
                  >
                    <u.icon className={`h-5 w-5 ${u.ai ? 'text-violet-soft' : 'text-cyan-soft'}`} />
                  </span>
                  <span className={`grid h-8 w-8 place-items-center rounded-full border border-line text-subtle transition-[color,border-color,background-color,transform] duration-200 ease-out group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:bg-white/[0.06] group-hover:text-fg ${u.ai ? 'group-hover:border-violet/50' : 'group-hover:border-cyan/50'}`}>
                    <ArrowUpRight className="h-4 w-4" />
                  </span>
                </div>
                <h4 className="mt-6 font-display text-base font-bold text-fg">{u.name}</h4>
                <p className="mt-1.5 text-sm text-muted">{u.body}</p>
              </button>
            </motion.li>
          ))}
        </ul>
      </div>
    </section>
  )
}

function CvVisual() {
  return (
    <div className="flex h-full gap-3">
      <div className="flex w-1/3 flex-col items-center gap-2 rounded-lg bg-white/[0.04] p-2.5">
        <span className="h-8 w-8 rounded-full bg-platinum/25" />
        <span className="h-1.5 w-10 rounded bg-white/25" />
        <span className="h-1 w-8 rounded bg-white/10" />
        <span className="mt-1 h-1 w-9 rounded bg-white/10" />
        <span className="h-1 w-7 rounded bg-white/10" />
      </div>
      <div className="flex flex-1 flex-col gap-2 py-1">
        <span className="h-2 w-2/3 rounded bg-white/30" />
        <span className="h-1.5 w-full rounded bg-white/10" />
        <span className="h-1.5 w-5/6 rounded bg-white/10" />
        <span className="mt-2 h-2 w-1/2 rounded bg-mint/40" />
        <span className="h-1.5 w-full rounded bg-white/10" />
        <span className="h-1.5 w-4/6 rounded bg-white/10" />
        <span className="h-1.5 w-5/6 rounded bg-white/10" />
      </div>
    </div>
  )
}

function QrVisual() {
  const cells = '111011101011010101110000110101110101111010001011110110101110111010111100101101101'
  return (
    <div className="flex h-full items-center gap-4">
      <div className="grid aspect-square h-full shrink-0 grid-cols-9 gap-[2px] rounded-lg bg-platinum-soft p-2">
        {cells.split('').map((c, i) => (
          <span key={i} className={c === '1' ? 'bg-ink' : 'bg-transparent'} />
        ))}
      </div>
      <div className="flex min-w-0 flex-col gap-2">
        <span className="text-[11px] font-semibold text-fg">Scan to pay</span>
        <span className="text-[10px] text-subtle">LKR 500 · Rhythm Night</span>
        <span className="mt-1 h-5 w-20 rounded-md bg-mint/20" />
      </div>
    </div>
  )
}

function HumanizerVisual() {
  return (
    <div className="flex h-full flex-col justify-center gap-2.5 text-[11px] leading-snug">
      <p className="rounded-md bg-white/[0.04] px-2.5 py-1.5 text-subtle line-through decoration-white/30">
        Furthermore, it is imperative to note that the utilisation of…
      </p>
      <p className="rounded-md bg-violet/10 px-2.5 py-1.5 text-violet-soft ring-1 ring-violet/25">
        It’s worth noting that using ratio analysis shows…
      </p>
    </div>
  )
}

const FEATURED = [
  {
    name: 'CV Maker',
    icon: FileUser,
    body: 'Build an ATS-friendly résumé for internships and graduate roles, with templates reviewed by our industry mentors.',
    meta: '29 templates · PDF export',
    ai: false,
    visual: <CvVisual />,
  },
  {
    name: 'QR Generator',
    icon: QrCode,
    body: 'Create custom QR codes and printable payment-QR posters for society events, fundraisers and project demos.',
    meta: 'LankaQR & URL codes',
    ai: false,
    visual: <QrVisual />,
  },
  {
    name: 'AI Humanizer',
    icon: Wand2,
    body: 'Refine stiff academic drafts into clear, natural writing while keeping your argument and citations intact.',
    meta: 'Up to 2,000 words',
    ai: true,
    visual: <HumanizerVisual />,
  },
]

const UTILITIES = [
  { name: 'Merge PDF', body: 'Combine lecture slides into one file.', icon: Combine, ai: false },
  { name: 'Split PDF', body: 'Pull out just the pages you need.', icon: Scissors, ai: false },
  { name: 'PDF to Image', body: 'Turn any page into a PNG or JPG.', icon: FileImage, ai: false },
  { name: 'Image to PDF', body: 'Snap handwritten notes into a PDF.', icon: ImageIcon, ai: false },
  { name: 'Compress PDF', body: 'Shrink files under upload limits.', icon: Minimize2, ai: false },
  { name: 'AI Citation Generator', body: 'APA and Harvard references in a click.', icon: Quote, ai: true },
  { name: 'Word & Read-Time Counter', body: 'Words, characters and reading time.', icon: Clock3, ai: false },
  { name: 'AI Summarizer & Paraphraser', body: 'Condense readings or reword a passage.', icon: Sparkles, ai: true },
]
