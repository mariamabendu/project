import { useState, useEffect } from 'react'
import { useRouter } from '../App'
import { useAuth } from '../context/AuthContext'
import IssueCertificateModal from '../components/IssueCertificateModal'
import ShareCertificateModal from '../components/ShareCertificateModal'
import { checkIsOfficer, getConnectedAccounts, getChainId } from '../utils/contract'

// ── Constants ─────────────────────────────────────────────────────────────────
const EVENT_STYLE = {
  title_issuance:     { iconBg: 'bg-primary/5 text-primary',    icon: 'contract',      badge: 'Title Issued', badgeStyle: 'bg-secondary text-on-secondary' },
  title_transfer:     { iconBg: 'bg-primary/5 text-primary',    icon: 'swap_horiz',    badge: 'Transfer',     badgeStyle: 'bg-secondary text-on-secondary' },
  lien_registry:      { iconBg: 'bg-tertiary/5 text-tertiary',  icon: 'lock',          badge: 'Lien Added',   badgeStyle: 'bg-tertiary text-on-tertiary' },
  dispute_escalation: { iconBg: 'bg-error/5 text-error',        icon: 'priority_high', badge: 'Escalated',    badgeStyle: 'bg-error text-on-error' },
  verification:       { iconBg: 'bg-secondary/5 text-secondary', icon: 'verified',     badge: 'Verified',     badgeStyle: 'bg-secondary text-on-secondary' },
  other:              { iconBg: 'bg-primary/5 text-primary',    icon: 'receipt_long',  badge: 'Event',        badgeStyle: 'bg-surface-container text-on-surface' },
}

const STATUS_STYLE = {
  anchored:        'bg-secondary-container/20 text-on-secondary-container',
  pending_wallet:  'bg-tertiary-container/20 text-on-tertiary-container',
  disputed:        'bg-error-container/20 text-on-error-container',
  transferred:     'bg-primary-container/20 text-primary',
  // legacy
  verified:  'bg-secondary-container/20 text-on-secondary-container',
  pending:   'bg-tertiary-container/20 text-on-tertiary-container',
  rejected:  'bg-error-container/20 text-on-error-container',
}

// ── Sidebar nav item ──────────────────────────────────────────────────────────
function NavItem({ icon, label, active, onClick }) {
  return (
    <button
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm transition-all text-left ${
        active ? 'bg-white/10 text-white font-semibold' : 'text-white/50 hover:bg-white/5 hover:text-white/80'
      }`}
    >
      <span
        className={`material-symbols-outlined text-xl flex-shrink-0 ${active ? 'text-white/90' : 'text-white/40'}`}
        style={active ? { fontVariationSettings: "'FILL' 0" } : {}}
      >{icon}</span>
      <span className="truncate">{label}</span>
      {active && <span className="ml-auto w-2 h-2 rounded-full bg-[#a3e635] flex-shrink-0" />}
    </button>
  )
}

// ── Main component ────────────────────────────────────────────────────────────
export default function AdminDashboard() {
  const [activeNav,   setActiveNav]   = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [copiedHash,  setCopiedHash]  = useState(null)
  const [loading,     setLoading]     = useState(true)
  const [showIssue,   setShowIssue]   = useState(false)
  const [shareParcel, setShareParcel] = useState(null)
  const [apiData,     setApiData]     = useState({
    parcels: [], verifications: [], disputes: [], contracts: [],
  })

  const CONTRACT_ADDRESS = import.meta.env.VITE_REGISTRY_ADDRESS || null
  const { navigate }                = useRouter()
  const { user, logout, authFetch } = useAuth()
  const handleLogout = () => { logout(); navigate('/login') }

  // ── Officer check ──────────────────────────────────────────────────────────
  const [connectedWallet, setConnectedWallet] = useState(null)
  const [isOfficer,       setIsOfficer]       = useState(false)
  const [wrongNetwork,    setWrongNetwork]    = useState(false)

  useEffect(() => {
    async function checkOfficer() {
      const chainId = await getChainId()
      // Hardhat local = 31337 (0x7a69)
      if (chainId !== null && chainId !== 31337) {
        setWrongNetwork(true)
        setIsOfficer(false)
        return
      }
      setWrongNetwork(false)

      const accounts = await getConnectedAccounts()
      const addr = accounts[0] || null
      setConnectedWallet(addr)
      if (addr && CONTRACT_ADDRESS) {
        const ok = await checkIsOfficer(addr)
        setIsOfficer(ok)
      } else {
        setIsOfficer(false)
      }
    }
    checkOfficer()

    if (window.ethereum) {
      window.ethereum.on('accountsChanged', checkOfficer)
      window.ethereum.on('chainChanged',    checkOfficer)
      return () => {
        window.ethereum.removeListener('accountsChanged', checkOfficer)
        window.ethereum.removeListener('chainChanged',    checkOfficer)
      }
    }
  }, [CONTRACT_ADDRESS])

  const fetchData = () => {
    const base = 'http://localhost:8000/api'
    Promise.allSettled([
      authFetch(`${base}/parcels/`).then(r => r?.json()),
      authFetch(`${base}/verifications/`).then(r => r?.json()),
      authFetch(`${base}/disputes/`).then(r => r?.json()),
      authFetch(`${base}/contracts/`).then(r => r?.json()),
    ]).then(results => {
      const get = r => r.status === 'fulfilled' && r.value
        ? (Array.isArray(r.value) ? r.value : (r.value.results ?? []))
        : []
      setApiData({
        parcels:       get(results[0]),
        verifications: get(results[1]),
        disputes:      get(results[2]),
        contracts:     get(results[3]),
      })
      setLoading(false)
    })
  }

  useEffect(() => { fetchData() }, [authFetch])

  const copyHash = hash => {
    navigator.clipboard.writeText(hash).catch(() => {})
    setCopiedHash(hash)
    setTimeout(() => setCopiedHash(null), 1500)
  }

  // KPIs
  const dash = loading ? '—' : null
  const kpis = [
    { icon: 'grid_view',      iconBg: 'bg-primary-container/10 text-primary',   label: 'Fingerprints Anchored',  value: dash ?? apiData.parcels.length.toLocaleString() },
    { icon: 'pending_actions',iconBg: 'bg-tertiary-container/10 text-tertiary', label: 'Pending Verifications',  value: dash ?? apiData.verifications.filter(v => v.status === 'pending').length.toString() },
    { icon: 'task_alt',       iconBg: 'bg-secondary-container/10 text-secondary',label: 'Disputes Resolved',     value: dash ?? apiData.disputes.filter(d => d.status === 'resolved').length.toString() },
    { icon: 'report_problem', iconBg: 'bg-error-container/10 text-error',       label: 'Mismatch Flags',         value: dash ?? apiData.parcels.filter(p => p.status === 'disputed').length.toString() },
  ]

  // Audit rows
  const auditRows = apiData.parcels.slice(0, 5).map(p => ({
    parcel:     `#${p.parcel_id || p.id}`,
    owner:      p.owner_name || '—',
    action:     p.last_action || '—',
    status:     p.status || 'pending',
    statusStyle: STATUS_STYLE[p.status] ?? STATUS_STYLE.pending,
    hash:       p.blockchain_hash ? `${p.blockchain_hash.slice(0,6)}...${p.blockchain_hash.slice(-3)}` : '—',
    parcelObj:  p,
  }))

  // Contract events
  const contractEvents = apiData.contracts.slice(0, 3).map(c => {
    const s = EVENT_STYLE[c.event_type] ?? EVENT_STYLE.other
    return {
      ...s,
      title:    c.event_type?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) ?? '—',
      subtitle: `${c.contract_id}${c.parcel_id_ref ? ` — Parcel #${c.parcel_id_ref}` : ''}`,
      time:     c.created_at ? new Date(c.created_at).toLocaleString() : '—',
      block:    c.block_number ? `Block #${Number(c.block_number).toLocaleString()}` : '—',
    }
  })

  // Donut
  const verifiedCount = apiData.verifications.filter(v => v.status === 'verified').length
  const pendingCount  = apiData.verifications.filter(v => v.status === 'pending').length
  const rejectedCount = apiData.verifications.filter(v => v.status === 'rejected').length
  const totalVerif    = verifiedCount + pendingCount + rejectedCount
  const verifiedPct   = totalVerif > 0 ? Math.round((verifiedCount / totalVerif) * 100) : 0

  // Bar chart
  const monthCounts = Array(10).fill(0)
  apiData.parcels.forEach(p => {
    if (p.registered_at) { const m = new Date(p.registered_at).getMonth(); if (m < 10) monthCounts[m]++ }
  })
  const maxCount   = Math.max(...monthCounts, 1)
  const barHeights = monthCounts.map(c => Math.max(Math.round((c / maxCount) * 90), 2))

  // GIS
  const gisLegend = [{ color: 'bg-secondary', label: 'Verified' }, { color: 'bg-tertiary', label: 'Pending' }, { color: 'bg-error', label: 'Alert' }]
  const gisTiles  = loading ? [] : apiData.parcels.map(p => ({
    label: p.parcel_id,
    color: p.status === 'verified' ? 'bg-secondary/60' : p.status === 'disputed' ? 'bg-error/50' : 'bg-tertiary/50',
  }))

  return (
    <>
      <div className="bg-surface text-on-surface min-h-screen">

        {/* Mobile backdrop */}
        {sidebarOpen && <div className="fixed inset-0 z-40 lg:hidden" style={{background:'#3A3735aa'}} onClick={() => setSidebarOpen(false)} />}

        {/* ── SIDEBAR ── */}
        <aside className={`fixed left-0 top-0 h-full w-[272px] z-50 flex flex-col transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}
          style={{background:'#4B5563'}}>

          {/* Brand */}
          <div className="flex items-center gap-3 px-5 pt-6 pb-5 border-b border-white/10">
            <div className="w-11 h-11 rounded-2xl bg-white flex items-center justify-center flex-shrink-0 overflow-hidden shadow-sm">
              <img src="/logo.png" alt="DLVS" className="w-10 h-10 object-contain" />
            </div>
            <div className="min-w-0">
              <p className="font-bold text-base text-white truncate leading-tight">DLVS ministry</p>
              <p className="text-[11px] text-white/40 tracking-wide">certificate registry</p>
            </div>
            <button className="ml-auto lg:hidden text-white/40 hover:text-white p-1" onClick={() => setSidebarOpen(false)} aria-label="Close">
              <span className="material-symbols-outlined text-xl">close</span>
            </button>
          </div>

          {/* Issue CTA */}
          <div className="px-4 py-4">
            {isOfficer ? (
              <button
                onClick={() => { setShowIssue(true); setSidebarOpen(false) }}
                className="w-full flex items-center justify-center gap-2 rounded-2xl py-3.5 text-sm font-semibold transition-all active:scale-95 text-white/80 hover:text-white"
                style={{background:'#3A3735'}}
              >
                <span className="material-symbols-outlined text-lg text-white/70">add</span>
                Issue new certificate
              </button>
            ) : (
              <div className="rounded-2xl py-3 px-4 text-center cursor-not-allowed" style={{background:'#3A3735'}}>
                <p className="text-xs text-white/30 flex items-center justify-center gap-1.5">
                  <span className="material-symbols-outlined text-sm">lock</span>
                  {CONTRACT_ADDRESS ? 'Not an on-chain officer' : 'Contract not deployed'}
                </p>
              </div>
            )}
          </div>

          {/* Nav */}
          <nav className="flex-1 overflow-y-auto px-4 pt-2 pb-4 space-y-0.5">
            <p className="px-2 pb-3 text-[11px] font-medium text-white/30 tracking-widest">main</p>
            {[
              ['dashboard',   'Dashboard',     'dashboard'],
              ['description', 'Land records',  'records'],
              ['verified',    'Verifications', 'verifications'],
            ].map(([icon, label, key]) => (
              <NavItem key={key} icon={icon} label={label} active={activeNav === key}
                onClick={() => { setActiveNav(key); setSidebarOpen(false) }} />
            ))}

            <p className="px-2 pt-6 pb-3 text-[11px] font-medium text-white/30 tracking-widest">blockchain</p>
            {[
              ['history_edu',  'Smart contracts', 'contracts'],
              ['format_list_bulleted_add', 'Audit trail', 'audit'],
            ].map(([icon, label, key]) => (
              <NavItem key={key} icon={icon} label={label} active={activeNav === key}
                onClick={() => { setActiveNav(key); setSidebarOpen(false) }} />
            ))}
          </nav>

          {/* Network + officer badge */}
          <div className="px-4 py-3 border-t border-white/10 space-y-2">
            <div className="flex items-center gap-2 px-3 py-2.5 rounded-xl" style={{background:'#3A3735'}}>
              <span className={`w-2 h-2 rounded-full flex-shrink-0 ${wrongNetwork ? 'bg-error' : 'bg-[#a3e635] animate-pulse'}`} />
              <span className="text-xs text-white/50">{wrongNetwork ? 'Wrong network' : 'Hardhat local'}</span>
              <span className={`ml-auto text-[11px] font-mono ${wrongNetwork ? 'text-error' : 'text-[#a3e635]'}`}>
                {wrongNetwork ? 'Switch to 31337' : '31337'}
              </span>
            </div>
            <div className="flex items-center gap-2 px-3 py-2 rounded-xl" style={{background:'#3A3735'}}>
              <span className={`material-symbols-outlined text-sm flex-shrink-0 ${isOfficer ? 'text-[#a3e635]' : 'text-white/30'}`}>
                {isOfficer ? 'verified_user' : 'no_accounts'}
              </span>
              <span className="text-xs text-white/50 flex-1 truncate">
                {wrongNetwork ? 'Connect to Hardhat'
                  : isOfficer ? 'Ministry Officer'
                  : connectedWallet ? 'Not an officer'
                  : 'Wallet not connected'}
              </span>
              {connectedWallet && !wrongNetwork && (
                <span className="font-mono text-[10px] text-white/30 flex-shrink-0">
                  {connectedWallet.slice(0,6)}…{connectedWallet.slice(-3)}
                </span>
              )}
            </div>
          </div>

          {/* User card */}
          <div className="px-4 pb-5 pt-2 border-t border-white/10">
            <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl" style={{background:'#3A3735'}}>
              <div className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center flex-shrink-0">
                <span className="material-symbols-outlined text-white/60 text-base">
                  {user?.authMethod === 'metamask' ? 'account_balance_wallet' : 'person'}
                </span>
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-white/80 truncate">
                  {user?.wallet
                    ? `${user.wallet.slice(0,6)}...${user.wallet.slice(-2)}`
                    : user?.fullName}
                </p>
              </div>
              <button
                onClick={handleLogout}
                title="Sign out"
                className="flex-shrink-0 w-8 h-8 rounded-lg bg-white/5 hover:bg-white/15 flex items-center justify-center transition-colors"
              >
                <span className="material-symbols-outlined text-white/50 text-base">logout</span>
              </button>
            </div>
          </div>
        </aside>

        {/* ── TOP BAR ── */}
        <header className="fixed top-0 right-0 w-full lg:w-[calc(100%-272px)] h-16 bg-surface/90 backdrop-blur-md flex items-center justify-between px-4 md:px-6 z-40 border-b border-outline-variant/20">
          <div className="flex items-center gap-3 flex-1 min-w-0">
            <button className="lg:hidden p-2 rounded-full hover:bg-surface-container text-on-surface-variant" onClick={() => setSidebarOpen(true)} aria-label="Open sidebar">
              <span className="material-symbols-outlined">menu</span>
            </button>
            <div className="relative w-full max-w-sm hidden sm:block">
              <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/50 text-lg">search</span>
              <input type="search" placeholder="Search parcels, owners…" className="w-full bg-surface-container-low rounded-full py-2 pl-10 pr-4 text-sm text-on-surface outline-none focus:ring-2 focus:ring-primary/20 border border-transparent focus:border-primary/30 transition-all" />
            </div>
          </div>
          <div className="flex items-center gap-2 flex-shrink-0 ml-3">
            <button onClick={() => navigate('/verify')} className="hidden md:flex items-center gap-1.5 border border-outline-variant text-primary px-3 py-1.5 rounded-full text-xs font-semibold hover:bg-surface-container-high transition-all">
              <span className="material-symbols-outlined text-sm">fact_check</span>Verify
            </button>
            <button className="relative p-2 rounded-full hover:bg-surface-container text-on-surface-variant transition-all">
              <span className="material-symbols-outlined">notifications</span>
              <span className="absolute top-1.5 right-1.5 w-2 h-2 rounded-full bg-error border-2 border-surface" />
            </button>
            <div className="w-px h-6 bg-outline-variant/30 mx-1" />
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-primary flex items-center justify-center">
                <span className="material-symbols-outlined text-on-primary text-sm">{user?.authMethod === 'metamask' ? 'account_balance_wallet' : 'person'}</span>
              </div>
              <div className="hidden md:block">
                <p className="text-sm font-semibold text-primary leading-tight">{user?.fullName}</p>
                <p className="text-[10px] text-on-surface-variant">{user?.isSuperuser ? 'Super Admin' : user?.isStaff ? 'Staff' : 'User'}</p>
              </div>
            </div>
            <button onClick={handleLogout} title="Sign out" className="p-2 rounded-full hover:bg-error-container/20 text-error transition-all">
              <span className="material-symbols-outlined text-base">logout</span>
            </button>
          </div>
        </header>

        {/* ── MAIN ── */}
        <main className="lg:ml-[272px] mt-16 p-6 min-h-screen">

          {loading && (
            <div className="flex items-center gap-2 text-on-surface-variant text-sm mb-4">
              <span className="material-symbols-outlined text-sm animate-spin">refresh</span>Loading live data…
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
            {kpis.map(({ icon, iconBg, label, value }) => (
              <div key={label} className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm transition-all">
                <div className={`p-2 rounded-lg w-fit mb-4 ${iconBg}`}><span className="material-symbols-outlined">{icon}</span></div>
                <p className="text-on-surface-variant text-xs font-medium mb-1">{label}</p>
                <p className="text-2xl font-bold text-primary">{value}</p>
              </div>
            ))}
          </div>

          {/* Charts */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
            <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
              <h3 className="font-bold text-primary mb-6">Parcels Registered Per Month</h3>
              {loading ? <div className="h-64 flex items-center justify-center text-on-surface-variant text-sm">Loading…</div> : (
                <>
                  <div className="h-64 flex items-end justify-between gap-2 relative px-2">
                    <div className="absolute inset-0 bg-gradient-to-t from-primary/5 to-transparent pointer-events-none" />
                    {barHeights.map((h, i) => (
                      <div key={i} className="w-full bg-primary/20 rounded-t-sm hover:bg-primary/40 cursor-pointer transition-all" style={{ height: `${h}%` }} title={`${monthCounts[i]} parcels`} />
                    ))}
                  </div>
                  <div className="flex justify-between mt-2 px-2">
                    {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct'].map(m => <span key={m} className="text-xs text-on-surface-variant">{m}</span>)}
                  </div>
                </>
              )}
            </div>
            <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
              <h3 className="font-bold text-primary mb-6">Verification Status</h3>
              {loading ? <div className="flex items-center justify-center h-48 text-sm text-on-surface-variant">Loading…</div> : (
                <div className="flex flex-col items-center">
                  <div className="relative w-48 h-48 rounded-full border-[16px] border-surface-container-high flex items-center justify-center mb-6">
                    {totalVerif > 0 && <div className="absolute inset-0 rounded-full border-[16px] border-secondary border-l-transparent border-b-transparent transform rotate-45" />}
                    <div className="text-center">
                      <span className="text-2xl font-bold text-primary">{totalVerif === 0 ? '—' : `${verifiedPct}%`}</span>
                      <p className="text-xs text-on-surface-variant">Verified</p>
                    </div>
                  </div>
                  <div className="w-full space-y-2">
                    {[{color:'bg-secondary',label:'Verified',count:verifiedCount},{color:'bg-tertiary',label:'Pending',count:pendingCount},{color:'bg-error',label:'Rejected',count:rejectedCount}].map(({color,label,count}) => (
                      <div key={label} className="flex items-center justify-between">
                        <div className="flex items-center gap-2"><div className={`w-3 h-3 rounded-full ${color}`} /><span className="text-sm text-on-surface-variant">{label}</span></div>
                        <span className="text-sm font-semibold">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
          {/* ── Dashboard page ── */}
          {activeNav === 'dashboard' && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
                {kpis.map(({ icon, iconBg, label, value }) => (
                  <div key={label} className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
                    <div className={`p-2 rounded-lg w-fit mb-4 ${iconBg}`}><span className="material-symbols-outlined">{icon}</span></div>
                    <p className="text-on-surface-variant text-xs font-medium mb-1">{label}</p>
                    <p className="text-2xl font-bold text-primary">{value}</p>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
                  <h3 className="font-bold text-primary mb-6">Parcels Registered Per Month</h3>
                  {loading ? <div className="h-48 flex items-center justify-center text-sm text-on-surface-variant">Loading…</div> : (
                    <>
                      <div className="h-48 flex items-end justify-between gap-1.5 px-2">
                        {barHeights.map((h,i) => <div key={i} className="w-full bg-primary/20 rounded-t hover:bg-primary/40 transition-all" style={{height:`${h}%`}} title={`${monthCounts[i]} parcels`} />)}
                      </div>
                      <div className="flex justify-between mt-2 px-2">{['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct'].map(m=><span key={m} className="text-xs text-on-surface-variant">{m}</span>)}</div>
                    </>
                  )}
                </div>
                <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
                  <h3 className="font-bold text-primary mb-4">Verification Status</h3>
                  <div className="flex flex-col items-center">
                    <div className="relative w-40 h-40 rounded-full border-[14px] border-surface-container-high flex items-center justify-center mb-5">
                      {totalVerif>0 && <div className="absolute inset-0 rounded-full border-[14px] border-secondary border-l-transparent border-b-transparent rotate-45" />}
                      <div className="text-center"><span className="text-xl font-bold text-primary">{totalVerif===0?'—':`${verifiedPct}%`}</span><p className="text-xs text-on-surface-variant">Verified</p></div>
                    </div>
                    <div className="w-full space-y-2">
                      {[{color:'bg-secondary',label:'Verified',count:verifiedCount},{color:'bg-tertiary',label:'Pending',count:pendingCount},{color:'bg-error',label:'Rejected',count:rejectedCount}].map(({color,label,count})=>(
                        <div key={label} className="flex items-center justify-between">
                          <div className="flex items-center gap-2"><div className={`w-3 h-3 rounded-full ${color}`}/><span className="text-sm text-on-surface-variant">{label}</span></div>
                          <span className="text-sm font-semibold">{count}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </>
          )}

          {/* ── Land Records page ── */}
          {activeNav === 'records' && (
            <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm overflow-hidden">
              <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
                <div><h2 className="font-bold text-xl text-primary">Land Records</h2><p className="text-sm text-on-surface-variant mt-0.5">All registered parcels with certificate fingerprints</p></div>
                <button onClick={() => setShowIssue(true)} className="bg-primary text-on-primary px-4 py-2.5 rounded-xl text-sm font-semibold flex items-center gap-2 hover:shadow-lg active:scale-95 transition-all">
                  <span className="material-symbols-outlined text-base">add_circle</span>Issue Certificate
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-surface-container-low text-xs text-on-surface-variant font-semibold uppercase tracking-wider">
                    <tr>{['Parcel ID','Owner','Location','Status','Fingerprint','IPFS','Actions'].map(h=><th key={h} className="px-6 py-4 whitespace-nowrap">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {loading ? <tr><td colSpan={7} className="px-6 py-16 text-center text-sm text-on-surface-variant">Loading…</td></tr>
                    : apiData.parcels.length===0 ? <tr><td colSpan={7} className="px-6 py-16 text-center text-sm text-on-surface-variant">No records. Issue your first certificate.</td></tr>
                    : apiData.parcels.map(p=>(
                      <tr key={p.parcel_id} className="hover:bg-surface-container-low transition-colors">
                        <td className="px-6 py-4 font-semibold text-primary text-sm">{p.parcel_id}</td>
                        <td className="px-6 py-4 text-sm">{p.owner_name}</td>
                        <td className="px-6 py-4 text-sm text-on-surface-variant max-w-[160px] truncate">{p.location}</td>
                        <td className="px-6 py-4"><span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${STATUS_STYLE[p.status]??STATUS_STYLE.pending}`}>{p.status}</span></td>
                        <td className="px-6 py-4">{p.blockchain_hash?<div className="flex items-center gap-1 font-mono text-xs text-on-surface-variant bg-surface-container px-2 py-1 rounded border border-outline-variant/30 w-fit">{p.blockchain_hash.slice(0,8)}…<button className="material-symbols-outlined text-xs hover:text-primary" onClick={()=>copyHash(p.blockchain_hash)}>{copiedHash===p.blockchain_hash?'check':'content_copy'}</button></div>:<span className="text-xs text-on-surface-variant/40">—</span>}</td>
                        <td className="px-6 py-4">{p.ipfs_cid?<a href={`https://${import.meta.env.VITE_PINATA_GATEWAY||'gateway.pinata.cloud'}/ipfs/${p.ipfs_cid}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1 text-xs text-secondary hover:underline"><span className="material-symbols-outlined text-sm">open_in_new</span>View</a>:<span className="text-xs text-on-surface-variant/40">—</span>}</td>
                        <td className="px-6 py-4"><button onClick={()=>setShareParcel(p)} className="flex items-center gap-1 text-xs text-secondary font-semibold hover:underline"><span className="material-symbols-outlined text-sm">share</span>Share</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Verifications page ── */}
          {activeNav === 'verifications' && (
            <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm overflow-hidden">
              <div className="p-6 border-b border-outline-variant/30">
                <h2 className="font-bold text-xl text-primary">Verifications</h2>
                <p className="text-sm text-on-surface-variant mt-0.5">Certificate verification requests and outcomes</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-surface-container-low text-xs text-on-surface-variant font-semibold uppercase tracking-wider">
                    <tr>{['Parcel','Requested By','Verifier','Status','Date','Tx Hash'].map(h=><th key={h} className="px-6 py-4 whitespace-nowrap">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {loading ? <tr><td colSpan={6} className="px-6 py-16 text-center text-sm text-on-surface-variant">Loading…</td></tr>
                    : apiData.verifications.length===0 ? <tr><td colSpan={6} className="px-6 py-16 text-center text-sm text-on-surface-variant">No verification records found.</td></tr>
                    : apiData.verifications.map(v=>(
                      <tr key={v.id} className="hover:bg-surface-container-low transition-colors">
                        <td className="px-6 py-4 font-semibold text-primary text-sm">{v.parcel}</td>
                        <td className="px-6 py-4 text-sm">{v.requested_by||'—'}</td>
                        <td className="px-6 py-4 text-sm text-on-surface-variant">{v.verifier||'—'}</td>
                        <td className="px-6 py-4"><span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${STATUS_STYLE[v.status]??STATUS_STYLE.pending}`}>{v.status}</span></td>
                        <td className="px-6 py-4 text-xs text-on-surface-variant whitespace-nowrap">{v.created_at?new Date(v.created_at).toLocaleDateString():'—'}</td>
                        <td className="px-6 py-4 font-mono text-xs text-on-surface-variant">{v.blockchain_tx?`${v.blockchain_tx.slice(0,10)}…`:'—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ── Smart Contracts page ── */}
          {activeNav === 'contracts' && (
            <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm overflow-hidden">
              <div className="p-6 border-b border-outline-variant/30">
                <h2 className="font-bold text-xl text-primary">Smart Contracts</h2>
                <p className="text-sm text-on-surface-variant mt-0.5">On-chain events anchored to the LandRegistry contract</p>
              </div>
              <div className="p-4 space-y-3">
                {loading ? <p className="py-16 text-center text-sm text-on-surface-variant">Loading…</p>
                : apiData.contracts.length===0 ? <p className="py-16 text-center text-sm text-on-surface-variant">No contract events recorded yet.</p>
                : apiData.contracts.map(c=>{
                  const s = EVENT_STYLE[c.event_type]??EVENT_STYLE.other
                  return (
                    <div key={c.id} className="flex items-center justify-between p-4 bg-surface-container-low rounded-xl hover:bg-surface-container-high transition-all">
                      <div className="flex items-center gap-4">
                        <div className={`w-10 h-10 rounded-full flex items-center justify-center flex-shrink-0 ${s.iconBg}`}><span className="material-symbols-outlined">{s.icon}</span></div>
                        <div>
                          <p className="font-semibold text-primary text-sm">{c.event_type?.replace(/_/g,' ').replace(/\b\w/g,l=>l.toUpperCase())}</p>
                          <p className="text-xs text-on-surface-variant font-mono">{c.contract_id}{c.parcel_id_ref?` — #${c.parcel_id_ref}`:''}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-4 ml-4 flex-shrink-0">
                        <div className="text-right hidden sm:block">
                          <p className="text-xs font-semibold text-primary whitespace-nowrap">{c.created_at?new Date(c.created_at).toLocaleString():'—'}</p>
                          <p className="text-xs text-on-surface-variant">{c.block_number?`Block #${Number(c.block_number).toLocaleString()}`:'—'}</p>
                        </div>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold ${s.badgeStyle}`}>{s.badge}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* ── Audit Trail page ── */}
          {activeNav === 'audit' && (
            <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm overflow-hidden">
              <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
                <div><h2 className="font-bold text-xl text-primary">Audit Trail</h2><p className="text-sm text-on-surface-variant mt-0.5">Complete history of Ministry anchors and actions</p></div>
                <button className="border border-outline-variant text-primary px-4 py-2 rounded-xl text-sm font-semibold flex items-center gap-2 hover:bg-surface-container-high transition-all">
                  <span className="material-symbols-outlined text-base">download</span>Export CSV
                </button>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left">
                  <thead className="bg-surface-container-low text-xs text-on-surface-variant font-semibold uppercase tracking-wider">
                    <tr>{['Parcel ID','Owner','Last Action','Status','Fingerprint','Chain Tx','Share'].map(h=><th key={h} className="px-6 py-4 whitespace-nowrap">{h}</th>)}</tr>
                  </thead>
                  <tbody className="divide-y divide-outline-variant/20">
                    {loading ? <tr><td colSpan={7} className="px-6 py-16 text-center text-sm text-on-surface-variant">Loading…</td></tr>
                    : apiData.parcels.length===0 ? <tr><td colSpan={7} className="px-6 py-16 text-center text-sm text-on-surface-variant">No records found.</td></tr>
                    : apiData.parcels.map(p=>(
                      <tr key={p.parcel_id} className="hover:bg-surface-container-low transition-colors">
                        <td className="px-6 py-4 font-semibold text-primary text-sm">#{p.parcel_id}</td>
                        <td className="px-6 py-4 text-sm">{p.owner_name}</td>
                        <td className="px-6 py-4 text-sm text-on-surface-variant whitespace-nowrap">{p.last_action||'—'}</td>
                        <td className="px-6 py-4"><span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${STATUS_STYLE[p.status]??STATUS_STYLE.pending}`}>{p.status}</span></td>
                        <td className="px-6 py-4">{p.blockchain_hash?<div className="flex items-center gap-1 font-mono text-xs bg-surface-container px-2 py-1 rounded border border-outline-variant/30 w-fit">{p.blockchain_hash.slice(0,8)}…<button className="material-symbols-outlined text-xs hover:text-primary" onClick={()=>copyHash(p.blockchain_hash)}>{copiedHash===p.blockchain_hash?'check':'content_copy'}</button></div>:<span className="text-xs text-on-surface-variant/40">—</span>}</td>
                        <td className="px-6 py-4 font-mono text-xs text-on-surface-variant">{p.chain_tx_hash?`${p.chain_tx_hash.slice(0,10)}…`:<span className="text-on-surface-variant/40">—</span>}</td>
                        <td className="px-6 py-4"><button onClick={()=>setShareParcel(p)} className="flex items-center gap-1 text-xs text-secondary font-semibold hover:underline"><span className="material-symbols-outlined text-sm">share</span>Share</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

        </main>
      </div>

      {/* Modals */}
      {showIssue && (
        <IssueCertificateModal
          contractAddress={CONTRACT_ADDRESS}
          onClose={() => setShowIssue(false)}
          onSuccess={() => { setShowIssue(false); setLoading(true); fetchData() }}
        />
      )}
      {shareParcel && (
        <ShareCertificateModal
          parcel={shareParcel}
          onClose={() => setShareParcel(null)}
        />
      )}
    </>
  )
}
