import { useState, useEffect } from 'react'
import { useRouter } from '../App'
import { useAuth } from '../context/AuthContext'

const NAV_ITEMS = [
  { icon: 'dashboard',    label: 'Dashboard',       key: 'dashboard' },
  { icon: 'description',  label: 'Land Records',    key: 'records' },
  { icon: 'verified',     label: 'Verifications',   key: 'verifications' },
  { icon: 'history_edu',  label: 'Smart Contracts', key: 'contracts' },
  { icon: 'gavel',        label: 'Disputes',        key: 'disputes' },
  { icon: 'map',          label: 'GIS Map',         key: 'gis' },
  { icon: 'analytics',    label: 'Audit Trail',     key: 'audit' },
  { icon: 'group',        label: 'Users',           key: 'users' },
  { icon: 'settings',     label: 'Settings',        key: 'settings' },
]

const EVENT_STYLE = {
  title_issuance:     { iconBg: 'bg-primary/5 text-primary',   icon: 'contract',      badge: 'Title Issued', badgeStyle: 'bg-secondary text-on-secondary' },
  title_transfer:     { iconBg: 'bg-primary/5 text-primary',   icon: 'swap_horiz',    badge: 'Transfer',     badgeStyle: 'bg-secondary text-on-secondary' },
  lien_registry:      { iconBg: 'bg-tertiary/5 text-tertiary', icon: 'lock',          badge: 'Lien Added',   badgeStyle: 'bg-tertiary text-on-tertiary' },
  dispute_escalation: { iconBg: 'bg-error/5 text-error',       icon: 'priority_high', badge: 'Escalated',    badgeStyle: 'bg-error text-on-error' },
  verification:       { iconBg: 'bg-secondary/5 text-secondary',icon: 'verified',     badge: 'Verified',     badgeStyle: 'bg-secondary text-on-secondary' },
  other:              { iconBg: 'bg-primary/5 text-primary',   icon: 'receipt_long',  badge: 'Event',        badgeStyle: 'bg-surface-container text-on-surface' },
}

const STATUS_STYLE = {
  verified: 'bg-secondary-container/20 text-on-secondary-container',
  disputed: 'bg-error-container/20 text-on-error-container',
  pending:  'bg-tertiary-container/20 text-on-tertiary-container',
  rejected: 'bg-error-container/20 text-on-error-container',
}

export default function AdminDashboard() {
  const [activeNav, setActiveNav]   = useState('dashboard')
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [copiedHash, setCopiedHash] = useState(null)
  const [loading, setLoading]       = useState(true)
  const [apiData, setApiData]       = useState({
    parcels: [], verifications: [], disputes: [], contracts: [],
  })

  const { navigate }           = useRouter()
  const { user, logout, authFetch } = useAuth()

  const handleLogout = () => { logout(); navigate('/login') }

  // ── Fetch all live data ────────────────────────────────────────────────────
  useEffect(() => {
    const base = 'http://localhost:8000/api'
    Promise.allSettled([
      authFetch(`${base}/parcels/`).then(r => r?.json()),
      authFetch(`${base}/verifications/`).then(r => r?.json()),
      authFetch(`${base}/disputes/`).then(r => r?.json()),
      authFetch(`${base}/contracts/`).then(r => r?.json()),
    ]).then(results => {
      const get = (r) => r.status === 'fulfilled' && r.value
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
  }, [authFetch])

  const copyHash = (hash) => {
    navigator.clipboard.writeText(hash).catch(() => {})
    setCopiedHash(hash)
    setTimeout(() => setCopiedHash(null), 1500)
  }

  // ── KPI derivations ────────────────────────────────────────────────────────
  const dash = loading ? '—' : null
  const kpis = [
    {
      icon: 'grid_view', iconBg: 'bg-primary-container/10 text-primary',
      label: 'Certificate Fingerprints Anchored',
      value: dash ?? apiData.parcels.length.toLocaleString(),
    },
    {
      icon: 'pending_actions', iconBg: 'bg-tertiary-container/10 text-tertiary',
      label: 'Pending Verifications',
      value: dash ?? apiData.verifications.filter(v => v.status === 'pending').length.toString(),
    },
    {
      icon: 'task_alt', iconBg: 'bg-secondary-container/10 text-secondary',
      label: 'Disputes Resolved',
      value: dash ?? apiData.disputes.filter(d => d.status === 'resolved').length.toString(),
    },
    {
      icon: 'report_problem', iconBg: 'bg-error-container/10 text-error',
      label: 'Forged / Mismatch Flags',
      value: dash ?? apiData.parcels.filter(p => p.status === 'disputed').length.toString(),
    },
  ]

  // ── Audit table rows ───────────────────────────────────────────────────────
  const auditRows = apiData.parcels.slice(0, 5).map(p => ({
    parcel: `#${p.parcel_id || p.id}`,
    owner:  p.owner_name || '—',
    action: p.last_action || '—',
    status: p.status || 'pending',
    statusStyle: STATUS_STYLE[p.status] ?? STATUS_STYLE.pending,
    hash: p.blockchain_hash
      ? `${p.blockchain_hash.slice(0, 6)}...${p.blockchain_hash.slice(-3)}`
      : '—',
  }))

  // ── Contract events ────────────────────────────────────────────────────────
  const contractEvents = apiData.contracts.slice(0, 3).map(c => {
    const style = EVENT_STYLE[c.event_type] ?? EVENT_STYLE.other
    return {
      ...style,
      title:    c.event_type?.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()) ?? '—',
      subtitle: `${c.contract_id}${c.parcel_id_ref ? ` — Parcel #${c.parcel_id_ref}` : ''}`,
      time:     c.created_at ? new Date(c.created_at).toLocaleString() : '—',
      block:    c.block_number ? `Block #${Number(c.block_number).toLocaleString()}` : '—',
    }
  })

  // ── Donut chart ────────────────────────────────────────────────────────────
  const verifiedCount = apiData.verifications.filter(v => v.status === 'verified').length
  const pendingCount  = apiData.verifications.filter(v => v.status === 'pending').length
  const rejectedCount = apiData.verifications.filter(v => v.status === 'rejected').length
  const totalVerif    = verifiedCount + pendingCount + rejectedCount
  const verifiedPct   = totalVerif > 0 ? Math.round((verifiedCount / totalVerif) * 100) : 0

  // ── Bar chart (parcels registered per month Jan–Oct) ──────────────────────
  const monthCounts = Array(10).fill(0)
  apiData.parcels.forEach(p => {
    if (p.registered_at) {
      const m = new Date(p.registered_at).getMonth()
      if (m < 10) monthCounts[m]++
    }
  })
  const maxCount  = Math.max(...monthCounts, 1)
  const barHeights = monthCounts.map(c => Math.max(Math.round((c / maxCount) * 90), 2))

  // ── GIS legend rows ────────────────────────────────────────────────────────
  const gisLegend = [
    { color: 'bg-secondary', label: 'Verified' },
    { color: 'bg-tertiary',  label: 'Pending' },
    { color: 'bg-error',     label: 'Alert' },
  ]

  // ── GIS tiles driven by real parcel statuses ───────────────────────────────
  const gisTiles = loading
    ? []
    : apiData.parcels.map(p => ({
        label: p.parcel_id,
        color: p.status === 'verified' ? 'bg-secondary/60'
             : p.status === 'disputed' ? 'bg-error/50'
             : 'bg-tertiary/50',
      }))

  return (
    <div className="bg-surface text-on-surface font-body-md min-h-screen">

      {/* ── Sidebar ── */}
      {sidebarOpen && (
        <div className="fixed inset-0 bg-black/40 z-40 lg:hidden" onClick={() => setSidebarOpen(false)} />
      )}
      <aside className={`fixed left-0 top-0 h-full w-[280px] bg-surface-container shadow-sm flex flex-col py-6 px-2 z-50 overflow-y-auto custom-scrollbar transition-transform duration-300 ${sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'}`}>
        <div className="mb-10 px-4 flex items-center gap-3">
          <img src="/logo.png" alt="DLVS Logo" className="w-9 h-9 object-contain rounded-full" />
          <div>
            <h1 className="text-headline-md font-headline-md font-extrabold text-primary tracking-tight">DLVS Ministry</h1>
            <p className="text-label-md font-label-md text-on-surface-variant opacity-70 uppercase tracking-widest">Certificate Registry</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1">
          {NAV_ITEMS.map(({ icon, label, key }) => (
            <a
              key={key}
              href="#"
              onClick={e => { e.preventDefault(); setActiveNav(key); setSidebarOpen(false) }}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                activeNav === key
                  ? 'text-primary font-bold border-r-4 border-primary bg-surface-container-highest'
                  : 'text-on-surface-variant hover:bg-surface-container-highest'
              }`}
            >
              <span className="material-symbols-outlined">{icon}</span>
              <span className="text-body-md font-body-md">{label}</span>
            </a>
          ))}
        </nav>

        <div className="mt-10 px-4 pt-6 border-t border-outline-variant/30">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-primary-container flex items-center justify-center">
              <span className="material-symbols-outlined text-on-primary-container">person</span>
            </div>
            <div>
              <p className="text-label-md font-label-md text-primary">{user?.fullName}</p>
              <p className="text-xs text-on-surface-variant">
                {user?.isSuperuser ? 'Super Admin' : user?.isStaff ? 'Staff' : 'User'}
              </p>
            </div>
          </div>
          <button onClick={handleLogout} className="mt-4 w-full flex items-center gap-2 px-4 py-2 rounded-lg text-error hover:bg-error-container/20 transition-colors text-body-sm font-body-sm">
            <span className="material-symbols-outlined text-sm">logout</span>
            Sign Out
          </button>
          <button onClick={() => navigate('/')} className="mt-1 w-full flex items-center gap-2 px-4 py-2 rounded-lg text-on-surface-variant hover:bg-surface-container-highest transition-colors text-body-sm font-body-sm">
            <span className="material-symbols-outlined text-sm">arrow_back</span>
            Back to Landing Page
          </button>
        </div>
      </aside>

      {/* ── Top App Bar ── */}
      <header className="fixed top-0 right-0 w-full lg:w-[calc(100%-280px)] h-16 bg-surface/80 backdrop-blur-md flex justify-between items-center px-6 z-40 border-b border-outline-variant/30">
        <div className="flex items-center gap-4 flex-1">
          <button className="lg:hidden p-2 hover:bg-surface-container-low rounded-full text-on-surface-variant" onClick={() => setSidebarOpen(true)}>
            <span className="material-symbols-outlined">menu</span>
          </button>
          <div className="relative w-full max-w-md">
            <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-on-surface-variant/60">search</span>
            <input type="text" placeholder="Search by Parcel ID / Owner Name" className="w-full bg-surface-container-low border-none rounded-full py-2 pl-10 pr-4 text-body-sm focus:ring-2 focus:ring-primary/20 transition-all outline-none" />
          </div>
        </div>
        <div className="flex items-center gap-3 ml-4">
          <button className="p-2 hover:bg-surface-container-low rounded-full transition-all text-on-surface-variant">
            <span className="material-symbols-outlined">notifications</span>
          </button>
          <div className="h-8 w-px bg-outline-variant/30 mx-1" />
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-primary-container flex items-center justify-center ring-2 ring-primary-container/40">
              <span className="material-symbols-outlined text-on-primary-container text-sm">person</span>
            </div>
            <span className="hidden sm:block text-label-md font-label-md text-primary">{user?.fullName}</span>
          </div>
          <button onClick={handleLogout} title="Sign out" className="p-2 hover:bg-error-container/20 rounded-full transition-all text-error">
            <span className="material-symbols-outlined">logout</span>
          </button>
        </div>
      </header>

      {/* ── Main ── */}
      <main className="lg:ml-[280px] mt-16 p-6 min-h-screen">

        {/* Ministry context banner */}
        <div className="mb-6 p-4 rounded-xl bg-primary-container/10 border border-primary-container/30 flex items-start gap-3">
          <span className="material-symbols-outlined text-primary mt-0.5">account_balance</span>
          <div>
            <p className="text-body-md font-bold text-primary">Phase 1 — Ministry anchors official certificates</p>
            <p className="text-body-sm text-on-surface-variant mt-1">
              Physical titles are still issued by the Ministry. This portal registers cryptographic fingerprints on the ledger
              so buyers can verify documents before a sale. Only Ministry officials can create or approve on-chain records.
            </p>
          </div>
        </div>

        {/* Loading indicator */}
        {loading && (
          <div className="flex items-center gap-2 text-on-surface-variant text-body-sm mb-4">
            <span className="material-symbols-outlined text-sm animate-spin">refresh</span>
            Loading live data…
          </div>
        )}

        {/* KPI Row */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-6">
          {kpis.map(({ icon, iconBg, label, value }) => (
            <div key={label} className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm kpi-card-glow transition-all duration-300">
              <div className="mb-4">
                <div className={`p-2 rounded-lg w-fit ${iconBg}`}>
                  <span className="material-symbols-outlined">{icon}</span>
                </div>
              </div>
              <h3 className="text-on-surface-variant text-label-md font-label-md mb-1">{label}</h3>
              <p className="text-headline-md font-headline-md text-primary">{value}</p>
            </div>
          ))}
        </div>

        {/* Charts Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

          {/* Bar Chart */}
          <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
            <h3 className="text-body-lg font-headline-md text-primary mb-6">Parcels Registered Per Month</h3>
            {loading ? (
              <div className="h-64 flex items-center justify-center text-on-surface-variant text-body-sm">Loading…</div>
            ) : (
              <>
                <div className="h-64 flex items-end justify-between gap-2 relative overflow-hidden px-2">
                  <div className="absolute inset-0 bg-gradient-to-t from-primary/5 to-transparent pointer-events-none" />
                  {barHeights.map((h, i) => (
                    <div
                      key={i}
                      className="w-full bg-primary/20 rounded-t-sm transition-all hover:bg-primary/40 cursor-pointer"
                      style={{ height: `${h}%` }}
                      title={`${monthCounts[i]} parcels`}
                    />
                  ))}
                </div>
                <div className="flex justify-between mt-2 px-2">
                  {['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct'].map(m => (
                    <span key={m} className="text-xs text-on-surface-variant">{m}</span>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Donut Chart */}
          <div className="bg-surface-container-lowest border border-outline-variant/20 p-6 rounded-xl shadow-sm">
            <h3 className="text-body-lg font-headline-md text-primary mb-6">Verification Status</h3>
            {loading ? (
              <div className="flex items-center justify-center h-48 text-on-surface-variant text-body-sm">Loading…</div>
            ) : (
              <div className="flex flex-col items-center">
                <div className="relative w-48 h-48 rounded-full border-[16px] border-surface-container-high flex items-center justify-center mb-6">
                  {totalVerif > 0 && (
                    <div className="absolute inset-0 rounded-full border-[16px] border-secondary border-l-transparent border-b-transparent transform rotate-45" />
                  )}
                  <div className="text-center">
                    <span className="text-headline-md font-headline-md text-primary">
                      {totalVerif === 0 ? '—' : `${verifiedPct}%`}
                    </span>
                    <p className="text-label-sm text-on-surface-variant">Verified</p>
                  </div>
                </div>
                <div className="w-full space-y-2">
                  {[
                    { color: 'bg-secondary', label: 'Verified', count: verifiedCount },
                    { color: 'bg-tertiary',  label: 'Pending',  count: pendingCount },
                    { color: 'bg-error',     label: 'Rejected', count: rejectedCount },
                  ].map(({ color, label, count }) => (
                    <div key={label} className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <div className={`w-3 h-3 rounded-full ${color}`} />
                        <span className="text-body-sm text-on-surface-variant">{label}</span>
                      </div>
                      <span className="text-label-md font-label-md">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Data Row */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">

          {/* Audit Table */}
          <div className="lg:col-span-2 bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center">
              <h3 className="text-body-lg font-headline-md text-primary">Recent Ministry Anchors / Audit Trail</h3>
              <button className="text-primary text-label-md font-label-md flex items-center gap-1 hover:underline">
                Export CSV
                <span className="material-symbols-outlined text-sm">download</span>
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left">
                <thead className="bg-surface-container-low text-label-md text-on-surface-variant font-label-md uppercase tracking-wider">
                  <tr>
                    {['Parcel ID', 'Owner', 'Last Action', 'Status', 'Ledger Fingerprint'].map(h => (
                      <th key={h} className="px-6 py-4 whitespace-nowrap">{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-outline-variant/20">
                  {loading ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-on-surface-variant text-body-sm">Loading records…</td></tr>
                  ) : auditRows.length === 0 ? (
                    <tr><td colSpan={5} className="px-6 py-12 text-center text-on-surface-variant text-body-sm">No land records found.</td></tr>
                  ) : auditRows.map(({ parcel, owner, action, status, statusStyle, hash }) => (
                    <tr key={parcel} className="hover:bg-surface-container-low transition-colors cursor-pointer">
                      <td className="px-6 py-4 font-label-md text-primary whitespace-nowrap">{parcel}</td>
                      <td className="px-6 py-4 text-body-sm whitespace-nowrap">{owner}</td>
                      <td className="px-6 py-4 text-body-sm whitespace-nowrap">{action}</td>
                      <td className="px-6 py-4">
                        <span className={`px-2 py-1 rounded-full text-xs font-bold uppercase ${statusStyle}`}>{status}</span>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 font-label-sm text-on-surface-variant bg-surface-container px-2 py-1 rounded border border-outline-variant/30 w-fit">
                          {hash}
                          <button className="material-symbols-outlined text-xs hover:text-primary" onClick={() => copyHash(hash)} title="Copy">
                            {copiedHash === hash ? 'check' : 'content_copy'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* GIS Map */}
          <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm overflow-hidden flex flex-col">
            <div className="p-6 border-b border-outline-variant/30 flex justify-between items-center bg-surface-container-low/30">
              <h3 className="text-body-lg font-headline-md text-primary">GIS Parcel Monitor</h3>
              <span className="text-xs bg-secondary/10 text-secondary px-2 py-1 rounded-md font-bold uppercase">Live</span>
            </div>
            <div className="relative flex-1 min-h-[300px] bg-surface-dim">
              {loading ? (
                <div className="w-full h-full min-h-[300px] flex items-center justify-center text-on-surface-variant text-body-sm">
                  Loading map…
                </div>
              ) : gisTiles.length === 0 ? (
                <div className="w-full h-full min-h-[300px] flex items-center justify-center text-on-surface-variant text-body-sm">
                  No parcel data yet.
                </div>
              ) : (
                <div className="w-full h-full min-h-[300px] p-4 grid gap-1" style={{ gridTemplateColumns: `repeat(${Math.min(gisTiles.length, 6)}, 1fr)` }}>
                  {gisTiles.map((tile, i) => (
                    <div
                      key={i}
                      className={`rounded-sm transition-all hover:opacity-80 cursor-pointer ${tile.color}`}
                      style={{ minHeight: '28px' }}
                      title={tile.label}
                    />
                  ))}
                </div>
              )}
              {!loading && gisTiles.length > 0 && (
                <div className="absolute bottom-4 right-4 bg-white/90 backdrop-blur-sm p-3 rounded-lg shadow-lg space-y-2 border border-outline-variant/30">
                  {gisLegend.map(({ color, label }) => (
                    <div key={label} className="flex items-center gap-2 text-xs">
                      <div className={`w-3 h-3 ${color} rounded-sm`} />
                      <span>{label}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Smart Contract Activity */}
        <div className="bg-surface-container-lowest border border-outline-variant/20 rounded-xl shadow-sm">
          <div className="p-6 border-b border-outline-variant/30">
            <h3 className="text-body-lg font-headline-md text-primary">Smart Contract Activity</h3>
          </div>
          <div className="p-4 space-y-3">
            {loading ? (
              <p className="px-4 py-10 text-center text-on-surface-variant text-body-sm">Loading contract events…</p>
            ) : contractEvents.length === 0 ? (
              <p className="px-4 py-10 text-center text-on-surface-variant text-body-sm">No smart contract events recorded yet.</p>
            ) : contractEvents.map(({ iconBg, icon, title, subtitle, time, block, badge, badgeStyle }) => (
              <div key={subtitle} className="flex items-center justify-between p-4 bg-surface-container-low rounded-lg hover:bg-surface-container-high transition-all cursor-pointer">
                <div className="flex items-center gap-4">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center ${iconBg}`}>
                    <span className="material-symbols-outlined">{icon}</span>
                  </div>
                  <div>
                    <h4 className="font-bold text-primary">{title}</h4>
                    <p className="text-body-sm text-on-surface-variant">{subtitle}</p>
                  </div>
                </div>
                <div className="flex items-center gap-4 ml-4">
                  <div className="text-right hidden sm:block">
                    <p className="text-label-md font-label-md text-primary whitespace-nowrap">{time}</p>
                    <p className="text-xs text-on-surface-variant whitespace-nowrap">{block}</p>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-xs font-bold whitespace-nowrap ${badgeStyle}`}>{badge}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="p-6 border-t border-outline-variant/30 text-center">
            <button className="text-primary text-label-md font-bold hover:underline">View All Contract Events</button>
          </div>
        </div>

      </main>
    </div>
  )
}
