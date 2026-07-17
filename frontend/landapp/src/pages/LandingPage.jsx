import { useState, useEffect, useRef } from 'react'
import { useRouter } from '../App'

export default function LandingPage() {
  const [menuOpen, setMenuOpen] = useState(false)
  const { navigate } = useRouter()
  const sectionsRef = useRef([])

  const toggleMenu = () => {
    setMenuOpen(!menuOpen)
    document.body.style.overflow = menuOpen ? 'auto' : 'hidden'
  }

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
      {/* ── Top App Bar ── */}
      <header className="fixed top-0 w-full z-50 bg-surface-container-lowest/80 backdrop-blur-md shadow-sm">
        <div className="flex justify-between items-center px-4 md:px-10 py-4 max-w-[1280px] mx-auto">
          <div className="flex items-center gap-3">
            <img src="/logo.png" alt="DLVS Logo" className="w-10 h-10 object-contain rounded-full" />
            <span className="text-headline-md font-headline-md font-bold text-primary">DLVS</span>
          </div>
          <nav className="hidden md:flex items-center gap-6">
            <a href="#how-it-works" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">How it Works</a>
            <a href="#features" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">Features</a>
            <a href="#stakeholders" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">Stakeholders</a>
          </nav>
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => navigate('/login')}
              className="border border-outline text-primary px-5 py-2 rounded-full font-label-md text-label-md hover:bg-surface-container-high transition-all"
            >
              Ministry Portal
            </button>
            <button
              onClick={() => navigate('/verify')}
              className="bg-primary text-on-primary px-6 py-2 rounded-full font-label-md text-label-md active:scale-95 transition-transform"
            >
              Verify a Certificate
            </button>
          </div>
          <button className="md:hidden text-primary" onClick={toggleMenu}>
            <span className="material-symbols-outlined">menu</span>
          </button>
        </div>
      </header>

      {/* ── Mobile Drawer ── */}
      {menuOpen && (
        <div className="fixed inset-0 bg-black/40 z-[60]" onClick={toggleMenu} />
      )}
      <nav className={`fixed left-0 top-0 h-full w-[280px] bg-surface z-[70] transition-transform duration-300 p-6 shadow-lg ${menuOpen ? 'translate-x-0' : '-translate-x-full'}`}>
        <div className="flex justify-between items-center mb-10">
          <span className="font-headline-md text-headline-md font-bold text-primary">DLVS Menu</span>
          <button onClick={toggleMenu}><span className="material-symbols-outlined">close</span></button>
        </div>
        <div className="flex flex-col gap-4">
          {[
            { icon: 'home', label: 'Home', active: true },
            { icon: 'account_tree', label: 'How it Works' },
            { icon: 'gavel', label: 'For Government' },
            { icon: 'groups', label: 'For Citizens' },
            { icon: 'contact_support', label: 'Contact' },
          ].map(({ icon, label, active }) => (
            <a
              key={label}
              href="#"
              onClick={toggleMenu}
              className={`flex items-center gap-4 p-4 rounded-full font-label-md text-label-md transition-all ${
                active
                  ? 'bg-secondary-container text-on-secondary-container'
                  : 'text-on-surface-variant hover:bg-surface-container-high'
              }`}
            >
              <span className="material-symbols-outlined">{icon}</span>
              {label}
            </a>
          ))}
          <button
            onClick={() => { toggleMenu(); navigate('/verify') }}
            className="flex items-center gap-4 p-4 rounded-full font-label-md text-label-md bg-primary text-on-primary mt-4"
          >
            <span className="material-symbols-outlined">fact_check</span>
            Verify a Certificate
          </button>
          <button
            onClick={() => { toggleMenu(); navigate('/login') }}
            className="flex items-center gap-4 p-4 rounded-full font-label-md text-label-md border border-outline text-primary"
          >
            <span className="material-symbols-outlined">admin_panel_settings</span>
            Ministry Portal
          </button>
        </div>
      </nav>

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
                so buyers like Abel can prove Abass&apos;s paper hasn&apos;t been forged before any money changes hands.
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
            <div className="relative group">
              <div className="absolute -inset-4 bg-secondary-fixed/20 rounded-3xl blur-3xl opacity-50 group-hover:opacity-70 transition-opacity" />
              <div className="relative rounded-2xl w-full overflow-hidden border border-outline-variant shadow-2xl bg-primary-container">
                <div className="w-full h-72 md:h-96 flex items-center justify-center flex-col gap-6 p-8">
                  {/* Decorative blockchain grid illustration */}
                  <div className="grid grid-cols-4 gap-3">
                    {Array.from({ length: 16 }).map((_, i) => (
                      <div
                        key={i}
                        className={`w-12 h-12 rounded-lg flex items-center justify-center text-xs font-mono transition-all ${
                          i % 5 === 0
                            ? 'bg-secondary text-on-secondary'
                            : i % 3 === 0
                            ? 'bg-secondary-fixed/40 text-primary'
                            : 'bg-white/10 text-primary-fixed/60'
                        }`}
                      >
                        {i % 5 === 0 ? (
                          <span className="material-symbols-outlined text-sm">verified</span>
                        ) : i % 3 === 0 ? (
                          <span className="material-symbols-outlined text-sm">token</span>
                        ) : (
                          <span className="material-symbols-outlined text-sm">lock</span>
                        )}
                      </div>
                    ))}
                  </div>
                  <p className="text-primary-fixed/80 font-label-sm text-label-sm text-center">
                    Certificate fingerprint ↔ Ledger match
                  </p>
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
              { icon: 'payments', color: 'text-primary', border: 'hover:border-primary', title: 'Paying Before Verifying', desc: 'Buyers lose money when they trust a document that was never registered by the Ministry.' },
              { icon: 'visibility_off', color: 'text-secondary', border: 'hover:border-secondary', title: 'No Public Check', desc: 'There is no simple way for Abel to confirm Abass\'s certificate matches the official record.' },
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
                { step: '2', color: 'bg-primary text-on-primary', title: 'Seller Shares the Paper Certificate', desc: 'Abass wants to sell to Abel and hands over the physical or scanned certificate as usual.', border: 'border-outline-variant' },
                { step: '3', color: 'bg-primary text-on-primary', title: 'Buyer Verifies Before Paying (Phase 2)', desc: 'Abel uploads the document to DLVS. The system hashes it and compares to the Ministry record on the ledger.', border: 'border-outline-variant' },
                { step: '4', color: 'bg-secondary text-on-secondary', title: 'Match → Safe to Proceed', desc: 'Fingerprint match means the certificate is authentic. Mismatch → flagged — walk away before losing money. Transfer terms can then execute via smart contract.', border: 'border-secondary/20 border-2', verified: true },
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
        <section id="stakeholders" ref={addRef} className="bg-primary py-24 text-on-primary">
          <div className="px-4 md:px-10 max-w-[1280px] mx-auto">
            <h2 className="text-headline-lg font-headline-lg text-center mb-16">Built for Every Stakeholder</h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {[
                {
                  icon: 'person', title: 'For Buyers (Abel)',
                  items: ['Upload seller\'s certificate before paying', 'Instant match / mismatch result', 'Walk away if document is forged'],
                },
                {
                  icon: 'architecture', title: 'For Sellers (Abass)', featured: true,
                  items: ['Share your Ministry certificate as usual', 'Fingerprint already anchored by Ministry', 'Faster, trusted transfers after verification'],
                },
                {
                  icon: 'account_balance', title: 'For Ministry Officials',
                  items: ['Anchor certificate fingerprints (Phase 1)', 'Issue physical titles as today', 'Monitor fraud flags and audit trail'],
                },
              ].map(({ icon, title, items, featured }) => (
                <div key={title} className={`glass-panel p-8 rounded-3xl border border-white/10 flex flex-col items-center text-center ${featured ? 'scale-105 shadow-2xl relative z-10' : ''}`}>
                  <div className="w-16 h-16 rounded-full bg-secondary-container flex items-center justify-center mb-6">
                    <span className="material-symbols-outlined text-on-secondary-container text-3xl">{icon}</span>
                  </div>
                  <h3 className="text-headline-md font-headline-md mb-4 text-primary">{title}</h3>
                  <ul className="text-body-sm font-body-sm text-on-surface-variant space-y-3">
                    {items.map((item) => (
                      <li key={item} className="flex items-start gap-2">
                        <span className="material-symbols-outlined text-secondary text-sm">check_circle</span>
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

      {/* ── Footer ── */}
      <footer className="bg-surface-container-highest border-t border-outline-variant mt-0">
        <div className="flex flex-col md:flex-row justify-between items-center px-4 md:px-10 py-12 gap-8 max-w-[1280px] mx-auto">
          <div className="flex flex-col gap-4 text-center md:text-left">
            <div className="flex items-center gap-3 justify-center md:justify-start">
              <img src="/logo.png" alt="DLVS Logo" className="w-8 h-8 object-contain rounded-full" />
              <span className="font-label-md text-label-md font-bold text-primary">DLVS</span>
            </div>
            <p className="text-body-sm font-body-sm text-on-surface-variant max-w-xs">
              A verification layer on top of the Ministry of Lands — proving certificates haven&apos;t been tampered with.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-12 gap-y-4">
            {['Privacy Policy', 'Terms of Service', 'Blockchain Explorer', 'Node Status'].map((link) => (
              <a key={link} href="#" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">
                {link}
              </a>
            ))}
          </div>
          <div className="text-center md:text-right border-t md:border-t-0 border-outline-variant pt-8 md:pt-0 w-full md:w-auto">
            <p className="text-body-sm font-body-sm text-on-surface-variant">
              Digital Land Verification System
            </p>
            <div className="mt-4 flex gap-4 justify-center md:justify-end">
              {['share', 'mail'].map((icon) => (
                <span key={icon} className="w-8 h-8 rounded-full bg-surface-container-high flex items-center justify-center cursor-pointer hover:bg-primary hover:text-on-primary transition-all">
                  <span className="material-symbols-outlined text-sm">{icon}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}
