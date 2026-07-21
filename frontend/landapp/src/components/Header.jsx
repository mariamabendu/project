import { useState } from 'react'
import { useRouter } from '../App'

/**
 * Shared top navigation bar used across all pages.
 * Props:
 *   transparent – use the glassmorphic frosted variant (default: false = solid surface)
 */
export default function Header({ transparent = false }) {
  const { navigate } = useRouter()
  const [menuOpen, setMenuOpen] = useState(false)

  const toggle = () => {
    setMenuOpen(v => !v)
    document.body.style.overflow = menuOpen ? 'auto' : 'hidden'
  }

  const close = () => {
    setMenuOpen(false)
    document.body.style.overflow = 'auto'
  }

  const base = transparent
    ? 'bg-surface-container-lowest/80 backdrop-blur-md shadow-sm'
    : 'bg-surface-container-lowest shadow-sm border-b border-outline-variant/30'

  return (
    <>
      <header className={`fixed top-0 w-full z-50 ${base}`}>
        <div className="flex justify-between items-center px-4 md:px-10 py-4 max-w-[1280px] mx-auto">
          {/* Logo */}
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            aria-label="Go to home"
          >
            <img src="/logo.png" alt="DLVS Logo" className="w-10 h-10 object-contain rounded-full" />
            <span className="text-headline-md font-headline-md font-bold text-primary">DLVS</span>
          </button>

          {/* Desktop nav */}
          <nav className="hidden md:flex items-center gap-6" aria-label="Main navigation">
            <a href="/#how-it-works" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">
              How it Works
            </a>
            <a href="/#features" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">
              Features
            </a>
            <a href="/#stakeholders" className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors">
              Stakeholders
            </a>
          </nav>

          {/* Desktop CTAs */}
          <div className="hidden md:flex items-center gap-3">
            <button
              onClick={() => navigate('/login')}
              className="border border-outline text-primary px-5 py-2 rounded-full font-label-md text-label-md hover:bg-surface-container-high transition-all"
            >
              Sign In
            </button>
            <button
              onClick={() => navigate('/verify')}
              className="bg-primary text-on-primary px-6 py-2 rounded-full font-label-md text-label-md active:scale-95 transition-transform"
            >
              Verify a Certificate
            </button>
          </div>

          {/* Mobile menu button */}
          <button className="md:hidden text-primary p-1" onClick={toggle} aria-label="Open menu">
            <span className="material-symbols-outlined">menu</span>
          </button>
        </div>
      </header>

      {/* Mobile backdrop */}
      {menuOpen && (
        <div className="fixed inset-0 bg-black/40 z-[60]" onClick={close} />
      )}

      {/* Mobile drawer */}
      <nav
        className={`fixed left-0 top-0 h-full w-[280px] bg-surface z-[70] transition-transform duration-300 p-6 shadow-lg ${
          menuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        aria-label="Mobile navigation"
      >
        <div className="flex justify-between items-center mb-10">
          <span className="font-headline-md text-headline-md font-bold text-primary">DLVS</span>
          <button onClick={close} aria-label="Close menu">
            <span className="material-symbols-outlined">close</span>
          </button>
        </div>
        <div className="flex flex-col gap-2">
          {[
            { icon: 'home',            label: 'Home',         action: () => { close(); navigate('/') } },
            { icon: 'account_tree',    label: 'How it Works', action: () => { close(); document.querySelector('#how-it-works')?.scrollIntoView({ behavior: 'smooth' }) } },
            { icon: 'gavel',           label: 'For Government', action: close },
            { icon: 'groups',          label: 'For Citizens',   action: close },
          ].map(({ icon, label, action }) => (
            <button
              key={label}
              onClick={action}
              className="flex items-center gap-4 p-4 rounded-full font-label-md text-label-md text-on-surface-variant hover:bg-surface-container-high transition-all text-left"
            >
              <span className="material-symbols-outlined">{icon}</span>
              {label}
            </button>
          ))}

          <div className="border-t border-outline-variant/30 my-2" />

          <button
            onClick={() => { close(); navigate('/verify') }}
            className="flex items-center gap-4 p-4 rounded-full font-label-md text-label-md bg-primary text-on-primary"
          >
            <span className="material-symbols-outlined">fact_check</span>
            Verify a Certificate
          </button>
          <button
            onClick={() => { close(); navigate('/login') }}
            className="flex items-center gap-4 p-4 rounded-full font-label-md text-label-md border border-outline text-primary"
          >
            <span className="material-symbols-outlined">login</span>
            Sign In
          </button>
        </div>
      </nav>
    </>
  )
}
