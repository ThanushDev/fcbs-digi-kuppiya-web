import React, { Suspense, lazy, useMemo } from 'react'
import { useParams } from 'react-router-dom'
import { PublicToolLayout } from '../../components/landing/PublicToolLayout.jsx'
import { getPublicTool } from '../../lib/publicTools.js'

// Lazy components keyed by slug.
const LAZY = {
  'merge-pdf': lazy(() => import('../../components/tools/pdf/MergePDF')),
  'split-pdf': lazy(() => import('../../components/tools/pdf/SplitPDF')),
  'pdf-to-image': lazy(() => import('../../components/tools/pdf/PDFToImage')),
  'image-to-pdf': lazy(() => import('../../components/tools/pdf/ImageToPDF')),
  'compress-pdf': lazy(() => import('../../components/tools/pdf/CompressPDF')),
  'citation-generator': lazy(() => import('./PublicCitationGenerator')),
  'text-analyzer': lazy(() => import('../../components/tools/writing/TextAnalyzer')),
  'ai-summarizer': lazy(() => import('./PublicTextSummarizer')),
}

export default function PublicInAppTool() {
  const { toolId } = useParams()
  const entry = getPublicTool(toolId)
  if (!entry) {
    return (
      <PublicToolLayout title="Tool not found">
        <p className="text-muted">This tool does not exist. <a href="/#tools" className="text-mint underline">Back to Tools</a></p>
      </PublicToolLayout>
    )
  }
  const Comp = LAZY[toolId]
  return (
    <PublicToolLayout title={entry.title}>
      <Suspense fallback={<div className="py-20 text-center text-muted">Loading tool…</div>}>
        <Comp />
      </Suspense>
    </PublicToolLayout>
  )
}
