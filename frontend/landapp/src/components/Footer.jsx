import { useRouter } from '../App'

/**
 * Shared footer used across all pages.
 */
export default function Footer() {
  const { navigate } = useRouter()

  return (
    <footer className="bg-surface-container-highest border-t border-outline-variant">
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center px-4 md:px-10 py-12 gap-10 max-w-[1280px] mx-auto">

        {/* Brand */}
        <div className="flex flex-col gap-4">
          <button
            onClick={() => navigate('/')}
            className="flex items-center gap-3 hover:opacity-80 transition-opacity"
            aria-label="Go to home"
          >
            <img src="/logo.png" alt="DLVS Logo" className="w-8 h-8 object-contain rounded-full" />
            <span className="font-label-md text-label-md font-bold text-primary">DLVS</span>
          </button>
          <p className="text-body-sm font-body-sm text-on-surface-variant max-w-xs">
            A verification layer on top of the Ministry of Lands — proving certificates haven&apos;t been tampered with.
          </p>
        </div>

        {/* Quick links */}
        <div className="grid grid-cols-2 gap-x-12 gap-y-3">
          <button
            onClick={() => navigate('/verify')}
            className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors text-left"
          >
            Verify a Certificate
          </button>
          <button
            onClick={() => navigate('/login')}
            className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors text-left"
          >
            Ministry Portal
          </button>
          {['Privacy Policy', 'Terms of Service', 'Blockchain Explorer', 'Node Status'].map(link => (
            <a
              key={link}
              href="#"
              className="text-body-sm font-body-sm text-on-surface-variant hover:text-primary transition-colors"
            >
              {link}
            </a>
          ))}
        </div>

        {/* Right side */}
        <div className="flex flex-col items-start md:items-end gap-4">
          <p className="text-body-sm font-body-sm text-on-surface-variant">
            Digital Land Verification System
          </p>
          <div className="flex gap-3">
            {['share', 'mail'].map(icon => (
              <span
                key={icon}
                className="w-9 h-9 rounded-full bg-surface-container-high flex items-center justify-center cursor-pointer hover:bg-primary hover:text-on-primary transition-all"
              >
                <span className="material-symbols-outlined text-sm">{icon}</span>
              </span>
            ))}
          </div>
          <p className="text-label-sm font-label-sm text-on-surface-variant/60">
            © {new Date().getFullYear()} Ministry of Lands. All rights reserved.
          </p>
        </div>

      </div>
    </footer>
  )
}
