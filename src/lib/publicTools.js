import { lazy } from 'react'

export const PUBLIC_IN_APP_TOOLS = [
  { slug: 'merge-pdf', title: 'Merge PDF', loader: () => import('../components/tools/pdf/MergePDF') },
  { slug: 'split-pdf', title: 'Split PDF', loader: () => import('../components/tools/pdf/SplitPDF') },
  { slug: 'pdf-to-image', title: 'PDF to Image', loader: () => import('../components/tools/pdf/PDFToImage') },
  { slug: 'image-to-pdf', title: 'Image to PDF', loader: () => import('../components/tools/pdf/ImageToPDF') },
  { slug: 'compress-pdf', title: 'Compress PDF', loader: () => import('../components/tools/pdf/CompressPDF') },
  { slug: 'citation-generator', title: 'AI Citation Generator', loader: () => import('./../pages/publicTools/PublicCitationGenerator') },
  { slug: 'text-analyzer', title: 'Word & Read-Time Counter', loader: () => import('../components/tools/writing/TextAnalyzer') },
  { slug: 'ai-summarizer', title: 'AI Summarizer & Paraphraser', loader: () => import('./../pages/publicTools/PublicTextSummarizer') },
]

export function getPublicTool(slug) {
  return PUBLIC_IN_APP_TOOLS.find((t) => t.slug === slug)
}

export const PUBLIC_IN_APP_SLUGS = PUBLIC_IN_APP_TOOLS.map((t) => t.slug)
export default PUBLIC_IN_APP_TOOLS
