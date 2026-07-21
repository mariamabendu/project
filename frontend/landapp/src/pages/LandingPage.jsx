import { useEffect, useRef, useState } from 'react'
import { useRouter } from '../App'
import Header from '../components/Header'
import Footer from '../components/Footer'

const API = 'http://localhost:8000/api'

export default function LandingPage() {
  const { navigate } = useRouter()
  const sectionsRef = useRef([])
  const [stats, setStats] = useState(null)

  // Fetch live stats for hero panel
  useEffect(() => {
    fetch(`${API}/parcels/stats/`)
      .then(r => r.ok ? r.json() : null)
      .then(data => { if (data) setStats(data) })
      .catch(() => {})
  }, [])

  // Scroll reveal
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('opacity-100', 'translate-y-0')
            entry.target.classList.remove('opacity-0', 'translate-y-8')
          }
        })
      },
      { threshold: 0.1 }
    )
    sectionsRef.current.forEach((el) => {
      if (el) {
        el.classList.add('transition-all', 'duration-700', 'opacity-0', 'translate-y-8')
        observer.observe(el)
      }
    })
    return () => observer.disconnect()
  }, [])

  const addRef = (el) => {
    if (el && !sectionsRef.current.includes(el)) sectionsRef.current.push(el)
  }

  return (
    <div className="bg-surface-bright text-on-surface selection:bg-secondary-fixed-dim selection:text-on-secondary-fixed min-h-screen">
      <Header transparent />

      <main className="pt-20">
        {/* ── Hero Section ── */}
        <section ref={addRef} className="px-4 md:px-10 py-12 md:py-24 max-w-[1280px] mx-auto">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
            <div className="space-y-8">
              <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-tertiary-container/30 text-on-tertiary-container text-label-sm font-label-sm uppercase tracking-widest">
                <span className="material-symbols-outlined text-sm">verified</span>
                Trust layer — not a replacement registry
              </span>
              <h1 className="text-[32px] leading-[40px] md:text-[48px] md:leading-[56px] font-bold tracking-tight text-primary">
                Verify Before You Buy
              </h1>
              <p className="text-body-lg font-body-lg text-on-surface-variant max-w-xl">
                The Ministry of Lands still issues official certificates. DLVS adds a tamper-proof fingerprint on top —
                so buyers like Bendu can prove Abass&apos;s paper hasn&apos;t been forged before any money changes hands.
              </p>
              <div className="flex flex-col sm:flex-row gap-4">
                <button
                  onClick={() => navigate('/verify')}
                  className="bg-primary text-on-primary px-8 py-4 rounded-xl font-label-md text-label-md flex items-center justify-center gap-2 hover:shadow-xl transition-all active:scale-95"
                >
                  Upload Certificate to Verify
                  <span className="material-symbols-outlined">upload_file</span>
                </button>
                <a href="#how-it-works">
                  <button className="border-2 border-outline text-primary px-8 py-4 rounded-xl font-label-md text-label-md hover:bg-surface-container-high transition-all active:scale-95 w-full sm:w-auto">
                    How Verification Works
                  </button>
                </a>
              </div>
            </div>
            {/* Hero right — trust indicators panel */}
            <div className="relative group">
              <div className="absolute -inset-4 bg-secondary-fixed/20 rounded-3xl blur-3xl opacity-40 group-hover:opacity-60 transition-opacity" />
              <div className="relative rounded-2xl w-full border border-outline-variant shadow-xl bg-surface-container-lowest overflow-hidden">
                {/* Top banner */}
                <div className="bg-primary px-6 py-4 flex items-center gap-3">
                  <span className="material-symbols-outlined text-on-primary">verified_user</span>
                  <span className="text-label-md font-label-md text-on-primary tracking-wide">Ministry Ledger — Live Status</span>
                  <span className="ml-auto flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-secondary animate-pulse" />
                    <span className="text-label-sm font-label-sm text-on-primary/70">Active</span>
                  </span>
                </div>

                {/* Stats grid — live from API */}
                <div className="grid grid-cols-2 gap-px bg-outline-variant/20">
                  {[
                    { icon: 'fingerprint',   value: stats ? stats.total_parcels.toLocaleString() : '—',                                                    label: 'Fingerprints Anchored',  color: 'text-primary' },
                    { icon: 'task_alt',       value: stats ? (stats.by_status?.verified ?? 0).toLocaleString() : '—',                                      label: 'Verified Certificates',  color: 'text-secondary' },
                    { icon: 'report_problem', value: stats ? (stats.fraud_flagged ?? 0).toLocaleString() : '—',                                            label: 'Mismatch Flags',          color: 'text-error' },
                    { icon: 'gavel',          value: stats ? (stats.open_disputes ?? 0).toLocaleString() : '—',                                             label: 'Open Disputes',           color: 'text-tertiary' },
                  ].map(({ icon, value, label, color }) => (
                    <div key={label} className="bg-surface-container-lowest p-5 flex flex-col gap-2">
                      <span className={`material-symbols-outlined ${color}`}>{icon}</span>
                      <p className={`text-headline-md font-headline-md ${color}`}>{value}</p>
                      <p className="text-label-sm font-label-sm text-on-surface-variant">{label}</p>
                    </div>
                  ))}
                </div>

                {/* CTA row */}
                <div className="px-6 py-4 bg-surface-container-low flex items-center justify-between gap-4">
                  <p className="text-body-sm font-body-sm text-on-surface-variant">
                    Upload a certificate to check it against this ledger
                  </p>
                  <button
                    onClick={() => navigate('/verify')}
                    className="flex-shrink-0 bg-primary text-on-primary px-4 py-2 rounded-lg font-label-md text-label-md flex items-center gap-2 hover:shadow-md active:scale-95 transition-all"
                  >
                    <span className="material-symbols-outlined text-sm">fact_check</span>
                    Verify
                  </button>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Problems Section ── */}
        <section ref={addRef} className="px-4 md:px-10 py-24 max-w-[1280px] mx-auto">
          <div className="text-center mb-16">
            <span className="font-label-md text-label-md text-secondary font-bold tracking-widest uppercase mb-4 block">
              The Challenge
            </span>
            <h2 className="text-headline-lg font-headline-lg text-primary">Why Buyers Need DLVS</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {[
              { icon: 'content_copy', color: 'text-error', border: 'hover:border-error', title: 'Forged Certificates', desc: 'Sellers can alter or photocopy titles — paper alone is not proof of authenticity.' },
              { icon: 'payments', color: 'text-primary', border: 'hover:border-primary', title: 'Paying Before Verifying', desc: 'Buyers like Bendu lose money when they trust a document that was never registered by the Ministry.' },
              { icon: 'visibility_off', color: 'text-secondary', border: 'hover:border-secondary', title: 'No Public Check', desc: 'There is no simple way for Bendu to confirm Abass\'s certificate matches the official record.' },
              { icon: 'cloud_off', color: 'text-error', border: 'hover:border-error', title: 'Data Loss', desc: 'Paper records are vulnerable to fire, water damage, and physical theft.' },
              { icon: 'balance', color: 'text-primary', border: 'hover:border-primary', title: 'Land Disputes', desc: 'Unclear ownership claims clog courts and stall economic development.' },
              { icon: 'person_off', color: 'text-secondary', border: 'hover:border-secondary', title: 'Exclusion', desc: 'Marginalized groups frequently lose rights due to lack of formal registration.' },
            ].map(({ icon, color, border, title, desc }) => (
              <div key={title} className={`p-8 rounded-2xl bg-surface-container-lowest border border-outline-variant ${border} transition-colors`}>
                <span className={`material-symbols-outlined text-4xl ${color} mb-4 block`}>{icon}</span>
                <h3 className="text-headline-md font-headline-md mb-2">{title}</h3>
                <p className="text-body-md font-body-md text-on-surface-variant">{desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* ── How It Works ── */}
        <section id="how-it-works" ref={addRef} className="bg-surface-container-low py-24">
          <div className="px-4 md:px-10 max-w-3xl mx-auto">
            <div className="text-center mb-16">
              <h2 className="text-headline-lg font-headline-lg text-primary">Two Phases — Ministry + Buyer</h2>
              <p className="text-body-md font-body-md text-on-surface-variant mt-4">Blockchain proves the document hasn&apos;t been tampered with. The Ministry keeps legal authority.</p>
            </div>
            <div className="relative custom-timeline space-y-12">
              {[
                { step: '1', color: 'bg-primary text-on-primary', title: 'Ministry Anchors the Certificate (Phase 1)', desc: 'When Abass receives his official land certificate, the Ministry uploads a cryptographic fingerprint — not the PDF — tied to his identity and parcel ID.', border: 'border-outline-variant' },
                { step: '2', color: 'bg-primary text-on-primary', title: 'Seller Shares the Certificate', desc: 'Abass wants to sell to Bendu and shares the certificate via the DLVS portal — which generates a verification link sent directly to Bendu.', border: 'border-outline-variant' },
                { step: '3', color: 'bg-primary text-on-primary', title: 'Buyer Verifies Before Paying (Phase 2)', desc: 'Bendu uploads the document to DLVS. The system hashes it and compares to the Ministry record on the ledger.', border: 'border-outline-variant' },
                { step: '4', color: 'bg-secondary text-on-secondary', title: 'Match → Safe to Proceed', desc: 'Fingerprint match means the certificate is authentic. Mismatch → flagged — Bendu walks away before losing money. Transfer terms can then execute via smart contract.', border: 'border-secondary/20 border-2', verified: true },
              ].map(({ step, color, title, desc, border, verified }) => (
                <div key={step} className="relative pl-14 group">
                  <div className={`absolute left-0 top-0 w-10 h-10 rounded-full ${color} flex items-center justify-center font-bold z-10 group-hover:scale-110 transition-transform`}>
                    {step}
                  </div>
                  <div className={`bg-surface-container-lowest p-6 rounded-2xl shadow-sm border ${border}`}>
                    <h4 className="text-headline-md font-headline-md mb-2 flex items-center gap-2">
                      {title}
                      {verified && <span className="material-symbols-outlined text-secondary text-sm" style={{ fontVariationSettings: "'FILL' 1" }}>verified</span>}
                    </h4>
                    <p className="text-body-sm font-body-sm text-on-surface-variant">{desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── Features / Architecture ── */}
        <section id="features" ref={addRef} className="px-4 md:px-10 py-24 max-w-[1280px] mx-auto">
          <h2 className="text-headline-lg font-headline-lg text-primary text-center mb-16">What DLVS Adds to the Existing System</h2>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {[
              { icon: 'fingerprint', title: 'Certificate Fingerprints', desc: 'SHA-256 hashes of Ministry-issued documents — tamper-evident without storing the file on-chain.' },
              { icon: 'fact_check', title: 'Public Verification Portal', desc: 'Any buyer can upload a seller\'s certificate and get an instant match / mismatch result.' },
              { icon: 'account_balance', title: 'Ministry Authority Preserved', desc: 'Official certificates and legal title still flow through the Ministry — blockchain is the trust layer.' },
              { icon: 'terminal', title: 'Smart Contract Transfers', desc: 'After verification, escrow and lien checks execute automatically for the sale.' },
              { icon: 'map', title: 'GIS Boundary Checks', desc: 'Surveyors attach field data when plot lines are disputed during a verification.' },
              { icon: 'analytics', title: 'Audit Trail', desc: 'Every Ministry anchor and ownership change is timestamped and publicly checkable.' },
            ].map(({ icon, title, desc }) => (
              <div key={title} className="group relative bg-primary-container p-1 rounded-2xl overflow-hidden hover:shadow-2xl transition-all">
                <div className="bg-surface-container-lowest h-full w-full p-8 rounded-2xl">
                  <span className="material-symbols-outlined text-primary mb-4 text-3xl block">{icon}</span>
                  <h3 className="text-headline-md font-headline-md mb-3 text-primary">{title}</h3>
                  <p className="text-body-md font-body-md text-on-surface-variant">{desc}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ── Stakeholders Section ── */}
        <section id="stakeholders" ref={addRef} className="bg-surface-container-low py-24">
          <div className="px-4 md:px-10 max-w-[1280px] mx-auto">
            <div className="text-center mb-16">
              <span className="font-label-md text-label-md text-secondary font-bold tracking-widest uppercase mb-4 block">
                Who it serves
              </span>
              <h2 className="text-headline-lg font-headline-lg text-primary">Built for Every Stakeholder</h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  icon: 'person', title: 'For Buyers (Bendu)',
                  items: ['Upload seller\'s certificate before paying', 'Instant match / mismatch result', 'Walk away if document is forged'],
                  accent: 'border-primary/20 hover:border-primary/40',
                  iconBg: 'bg-primary-container text-primary',
                },
                {
                  icon: 'architecture', title: 'For Sellers (Abass)', featured: true,
                  items: ['Share your Ministry certificate via the portal', 'Fingerprint already anchored by Ministry', 'Faster, trusted transfers after verification'],
                  accent: 'border-secondary/30 hover:border-secondary/60',
                  iconBg: 'bg-secondary-container text-on-secondary-container',
                },
                {
                  icon: 'account_balance', title: 'For Ministry Officials',
                  items: ['Anchor certificate fingerprints (Phase 1)', 'Issue physical titles as today', 'Monitor fraud flags and audit trail'],
                  accent: 'border-tertiary/20 hover:border-tertiary/40',
                  iconBg: 'bg-tertiary-container text-on-tertiary-container',
                },
              ].map(({ icon, title, items, featured, accent, iconBg }) => (
                <div
                  key={title}
                  className={`bg-surface-container-lowest p-8 rounded-2xl border ${accent} flex flex-col items-center text-center transition-all ${
                    featured ? 'shadow-xl ring-2 ring-secondary/20 relative -translate-y-2' : 'shadow-sm'
                  }`}
                >
                  {featured && (
                    <span className="absolute -top-3 left-1/2 -translate-x-1/2 bg-secondary text-on-secondary text-label-sm font-label-sm px-3 py-1 rounded-full">
                      Most Common
                    </span>
                  )}
                  <div className={`w-16 h-16 rounded-2xl flex items-center justify-center mb-6 ${iconBg}`}>
                    <span className="material-symbols-outlined text-3xl">{icon}</span>
                  </div>
                  <h3 className="text-headline-md font-headline-md mb-4 text-primary">{title}</h3>
                  <ul className="text-body-sm font-body-sm text-on-surface-variant space-y-3 text-left w-full">
                    {items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-secondary text-sm mt-0.5 flex-shrink-0">check_circle</span>
                        {item}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </div>
  )
}
