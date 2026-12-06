import React from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, CheckCircle, Shield, FileText } from 'lucide-react'

import { useWindowScroll } from '../../hooks/useWindowScroll.js'
import { Navbar } from '../../components/landing/Navbar.jsx'
import { ContactFooter } from '../../components/landing/ContactFooter.jsx'
import { sections } from '../../content/privacy.jsx'

export default function PublicPrivacy() {
  const navigate = useNavigate()
  useWindowScroll()

  return (
    <div className="min-h-screen overflow-x-clip bg-ink text-fg font-sans">
      <Navbar onAuth={(tab) => (tab === 'login' ? navigate('/login') : navigate('/register'))} />
      <main className="mx-auto max-w-7xl px-5 pt-20 pb-12 sm:px-8">
        <button
          onClick={() => navigate('/')}
          className="mb-6 inline-flex items-center gap-2 text-sm font-medium text-muted hover:text-fg"
        >
          <ArrowLeft className="w-4 h-4" /> Back to home
        </button>
        <h1 className="mb-6 font-display text-3xl font-bold tracking-[-0.02em] text-fg sm:text-4xl">
          Privacy Policy
        </h1>
        <p className="mb-8 max-w-2xl text-base leading-relaxed text-muted">
          Your privacy is our priority. This policy explains what data we collect, why we collect it, how we protect it,
          and your rights under the Sri Lanka Personal Data Protection Act (PDPA).
        </p>

        {/* Privacy content in a readable glass card */}
        <div className="glass rounded-[28px] border border-line p-6 sm:p-8 lg:p-10 shadow-[inset_0_1px_0_rgba(255,255,255,0.04)] max-w-3xl">
          {sections.map((section) => (
            <section key={section.id} className="space-y-3 last:space-y-0">
              <h2 className="text-lg font-bold tracking-tight text-fg">{section.title}</h2>
              {section.isCritical && (
                <span className="inline-block px-2 py-0.5 text-[10px] font-medium bg-red-100 text-red-700 rounded">CRITICAL</span>
              )}
              {section.isBinding && (
                <span className="inline-block px-2 py-0.5 text-[10px] font-medium bg-indigo-100 text-indigo-700 rounded">BINDING</span>
              )}
              <p className="mt-1 text-sm leading-relaxed text-muted">{section.description}</p>

              {section.items && (
                <dl className="mt-3 space-y-3">
                  {section.items.map((item, idx) => (
                    <div key={idx} className="flex gap-3">
                      {typeof item === 'string' ? (
                        <>
                          <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-ink-2 flex items-center justify-center">
                            <CheckCircle className="w-3.5 h-3.5 text-mint" />
                          </div>
                          <div>
                            <dd className="text-sm leading-relaxed text-fg">{item}</dd>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex-shrink-0 w-7 h-7 rounded-lg bg-ink-2 flex items-center justify-center">
                            <item.icon className="w-3.5 h-3.5 text-fg/80" />
                          </div>
                          <div>
                            <dt className="text-xs font-semibold text-fg/90 uppercase tracking-wider">{item.label}</dt>
                            <dd className="text-sm leading-relaxed text-muted mt-0.5">{item.desc}</dd>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </dl>
              )}

              {section.criticalPoints && (
                <div className="mt-3 space-y-2">
                  {section.criticalPoints.map((point, idx) => (
                    <div key={idx} className="flex gap-3 p-3 rounded-xl border border-line bg-ink-2/50">
                      <div className={`flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${point.color}`}>
                        <point.icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-sm font-semibold text-fg">{point.title}</h3>
                        <p className="text-xs leading-relaxed text-muted">{point.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section.measures && (
                <div className="mt-3 space-y-3">
                  {section.measures.map((measure, idx) => (
                    <div key={idx} className="flex gap-3">
                      <div className="flex-shrink-0 w-8 h-8 rounded-xl bg-ink-2 flex items-center justify-center">
                        <measure.icon className="w-4 h-4 text-mint" />
                      </div>
                      <div>
                        <h3 className="text-sm font-semibold text-fg">{measure.title}</h3>
                        <p className="text-xs leading-relaxed text-muted mt-0.5">{measure.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section.rights && (
                <div className="mt-3 space-y-2">
                  {section.rights.map((right, idx) => (
                    <div key={idx} className="flex gap-3 p-3 rounded-xl bg-ink-2/50 border border-line">
                      <div className={`flex-shrink-0 w-7 h-7 rounded-lg flex items-center justify-center ${right.color}`}>
                        <right.icon className="w-3.5 h-3.5" />
                      </div>
                      <div className="flex-1">
                        <h3 className="text-sm font-semibold text-fg">{right.title}</h3>
                        <p className="text-xs leading-relaxed text-muted">{right.desc}</p>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              {section.commitments && (
                <div className="mt-3 space-y-2">
                  {section.commitments.map((commitment, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-xs leading-relaxed text-muted">
                      <Shield className="w-4 h-4 text-mint flex-shrink-0 mt-0.5" />
                      <span className="font-medium">{commitment}</span>
                    </div>
                  ))}
                </div>
              )}

              {section.compliance && (
                <div className="mt-3 space-y-3">
                  {section.compliance.map((item, idx) => (
                    <div key={idx} className="flex items-start gap-3 text-xs leading-relaxed text-muted p-3 bg-ink-2/50 rounded-lg">
                      <FileText className="w-4 h-4 text-mint flex-shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </div>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>
      </main>
      <ContactFooter />
    </div>
  )
}
