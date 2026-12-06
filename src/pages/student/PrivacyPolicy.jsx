import { useState } from 'react'
import { Shield, CheckCircle, Lock, UserCheck, AlertCircle, FileText, ChevronDown, ChevronUp } from 'lucide-react'

import { sections } from '../../content/privacy.jsx'

export default function PrivacyPolicy() {
  const [expanded, setExpanded] = useState(new Set(['collection', 'face-verification']))

  const toggleSection = (id) => {
    setExpanded(prev => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const isOpen = (id) => expanded.has(id)

  return (
    <div className="animate-fade-in max-w-4xl mx-auto space-y-6">
      {/* Header */}
      <div className="text-center mb-8">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-indigo-100 text-indigo-600 mb-4">
          <Shield className="w-8 h-8" />
        </div>
        <h1 className="text-3xl font-bold text-gray-900">Privacy Policy</h1>
        <p className="text-gray-500 mt-2 max-w-2xl mx-auto">
          Your privacy is our priority. This policy explains what data we collect, why we collect it, how we protect it, and your rights under the Sri Lanka Personal Data Protection Act (PDPA).
        </p>
        <div className="mt-4 flex items-center justify-center gap-3 text-sm text-gray-400">
          <span className="flex items-center gap-1 px-3 py-1 bg-emerald-50 text-emerald-700 rounded-full">
            <CheckCircle className="w-3.5 h-3.5" /> PDPA Compliant
          </span>
          <span className="flex items-center gap-1 px-3 py-1 bg-indigo-50 text-indigo-700 rounded-full">
            <Lock className="w-3.5 h-3.5" /> Firebase Secured
          </span>
          <span className="flex items-center gap-1 px-3 py-1 bg-amber-50 text-amber-700 rounded-full">
            <UserCheck className="w-3.5 h-3.5" /> Biometric Protected
          </span>
        </div>
      </div>

      {/* Sections */}
      <div className="space-y-4">
        {sections.map((section) => (
          <section key={section.id} className="card overflow-hidden border-gray-200 transition-all duration-300">
            <button
              onClick={() => toggleSection(section.id)}
              className="w-full px-6 py-4 flex items-start gap-4 hover:bg-gray-50 transition-colors text-left"
              aria-expanded={isOpen(section.id)}
            >
              <div className={`flex-shrink-0 w-10 h-10 rounded-xl flex items-center justify-center ${
                section.isCritical ? 'bg-red-50 text-red-600' :
                section.isBinding ? 'bg-indigo-50 text-indigo-600' :
                'bg-gray-100 text-gray-600'
              }`}>
                <section.icon className="w-5 h-5" />
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="text-lg font-semibold text-gray-900">{section.title}</h2>
                  {section.isCritical && (
                    <span className="px-2 py-0.5 text-[10px] font-medium bg-red-100 text-red-700 rounded">CRITICAL</span>
                  )}
                  {section.isBinding && (
                    <span className="px-2 py-0.5 text-[10px] font-medium bg-indigo-100 text-indigo-700 rounded">BINDING</span>
                  )}
                </div>
                <p className="text-sm text-gray-500 mt-1">{section.description}</p>
              </div>
              <div className="flex-shrink-0">
                {isOpen(section.id) ? (
                  <ChevronUp className="w-5 h-5 text-gray-400 mt-1" />
                ) : (
                  <ChevronDown className="w-5 h-5 text-gray-400 mt-1" />
                )}
              </div>
            </button>

            <div className={`${isOpen(section.id) ? 'animate-slide-down' : 'hidden'} px-6 pb-6 pt-2`}>
              <div className="border-t border-gray-100 pt-4 space-y-4">

                {section.items && (
                  <dl className="space-y-4">
                    {section.items.map((item, idx) => (
                      <div key={idx} className="flex gap-3">
                        {typeof item === 'string' ? (
                          <>
                            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center">
                              <CheckCircle className="w-4 h-4 text-emerald-500" />
                            </div>
                            <div>
                              <dd className="text-sm text-gray-600">{item}</dd>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="flex-shrink-0 w-8 h-8 rounded-lg bg-gray-50 flex items-center justify-center">
                              <item.icon className="w-4 h-4 text-gray-500" />
                            </div>
                            <div>
                              <dt className="font-medium text-gray-900">{item.label}</dt>
                              <dd className="text-sm text-gray-500 mt-0.5">{item.desc}</dd>
                            </div>
                          </>
                        )}
                      </div>
                    ))}
                  </dl>
                )}

                {section.criticalPoints && (
                  <div className="space-y-3">
                    {section.criticalPoints.map((point, idx) => (
                      <div key={idx} className="flex gap-3 p-3 rounded-xl border">
                        <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${point.color}`}>
                          <point.icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900">{point.title}</h3>
                          <p className="text-sm text-gray-600 mt-0.5">{point.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {section.measures && (
                  <div className="space-y-4">
                    {section.measures.map((measure, idx) => (
                      <div key={idx} className="flex gap-4">
                        <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-indigo-50 flex items-center justify-center">
                          <measure.icon className="w-5 h-5 text-indigo-600" />
                        </div>
                        <div>
                          <h3 className="font-medium text-gray-900">{measure.title}</h3>
                          <p className="text-sm text-gray-600 mt-0.5">{measure.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {section.rights && (
                  <div className="space-y-3">
                    {section.rights.map((right, idx) => (
                      <div key={idx} className="flex gap-3 p-3 rounded-xl bg-gray-50 border">
                        <div className={`flex-shrink-0 w-8 h-8 rounded-lg flex items-center justify-center ${right.color} bg-opacity-10`}>
                          <right.icon className="w-4 h-4" />
                        </div>
                        <div className="flex-1">
                          <h3 className="font-semibold text-gray-900">{right.title}</h3>
                          <p className="text-sm text-gray-600 mt-0.5">{right.desc}</p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {section.commitments && (
                  <div className="space-y-2">
                    {section.commitments.map((commitment, idx) => (
                      <div key={idx} className="flex items-start gap-3 text-sm text-gray-700">
                        <Shield className="w-5 h-5 text-indigo-600 flex-shrink-0 mt-0.5" />
                        <span className="font-medium">{commitment}</span>
                      </div>
                    ))}
                  </div>
                )}

                {section.compliance && (
                  <div className="space-y-3">
                    {section.compliance.map((item, idx) => (
                      <div key={idx} className="flex items-start gap-3 text-sm text-gray-600 p-3 bg-gray-50 rounded-lg">
                        <FileText className="w-5 h-5 text-indigo-500 flex-shrink-0 mt-0.5" />
                        <span>{item}</span>
                      </div>
                    ))}
                  </div>
                )}

              </div>
            </div>
          </section>
        ))}
      </div>

      {/* Footer */}
      <div className="mt-8 p-6 bg-gray-50 rounded-2xl border border-gray-200">
        <div className="flex items-start gap-4">
          <div className="flex-shrink-0 w-10 h-10 rounded-xl bg-indigo-100 flex items-center justify-center">
            <AlertCircle className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h3 className="font-semibold text-gray-900">Questions or Concerns?</h3>
            <p className="text-sm text-gray-600 mt-1">
              For any privacy concerns, data deletion requests, or questions regarding your personal data, you can contact our Platform Administration Team directly through the in-app support channel or email us at <a href="mailto:fcbsdigikuppiya@gmail.com" className="text-indigo-600 hover:underline font-medium">fcbsdigikuppiya@gmail.com</a>. You may also lodge a complaint with the Sri Lanka Data Protection Authority if you believe your privacy rights have been violated.
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}
