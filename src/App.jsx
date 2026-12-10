
import { useEffect, useState } from 'react'
import { supabase } from './supabase'
import './App.css'
import Videos from './Videos'
import MonthlyTargets from './MonthlyTargets'
import ClientPerformance from './ClientPerformance'
import AnalyticsReports from './AnalyticsReports'
import Backup from './Backup'

function App() {
  const [isOnline, setIsOnline] = useState(navigator.onLine)
  const [showOnlineBanner, setShowOnlineBanner] = useState(false)
  const [session, setSession] = useState(null)
  const [checking, setChecking] = useState(true)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [activePage, setActivePage] = useState('Dashboard')
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [dashboardStats, setDashboardStats] = useState({
  total: 0,
  posted: 0,
  editing: 0,
  approvalPending: 0,
})

  const [clients, setClients] = useState([])
  const [loadingClients, setLoadingClients] = useState(false)
  const [showForm, setShowForm] = useState(false)
  const [saving, setSaving] = useState(false)
  const [clientName, setClientName] = useState('')
  const [contactPerson, setContactPerson] = useState('')
  const [phone, setPhone] = useState('')
  const [notes, setNotes] = useState('')
  const [clientError, setClientError] = useState('')
  const [search, setSearch] = useState('')
  const [editingClient, setEditingClient] = useState(null)


  
useEffect(() => {
  const handleOnline = () => {
    setIsOnline(true)
    setShowOnlineBanner(true)

    setTimeout(() => {
      setShowOnlineBanner(false)
    }, 3000)
  }

  const handleOffline = () => {
    setIsOnline(false)
    setShowOnlineBanner(false)
  }

  window.addEventListener('online', handleOnline)
  window.addEventListener('offline', handleOffline)

  return () => {
    window.removeEventListener('online', handleOnline)
    window.removeEventListener('offline', handleOffline)
  }
}, [])


  useEffect(() => {
    let mounted = true

    supabase.auth.getSession().then(({ data }) => {
      if (mounted) {
        setSession(data?.session ?? null)
        setChecking(false)
      }
    })

    const { data: { subscription } } =
      supabase.auth.onAuthStateChange((_event, currentSession) => {
        setSession(currentSession)
      })

    return () => {
      mounted = false
      subscription.unsubscribe()
    }
  }, [])

  useEffect(() => {
    if (session && activePage === 'Clients') {
      fetchClients()
    }
  }, [session, activePage])



  async function fetchDashboardStats() {
    const { data, error } = await supabase
      .from('videos')
      .select('posting_status, editing_status, approval_status')

    if (error) {
      console.error('Dashboard stats error:', error.message)
      return
    }

    const records = data || []

    setDashboardStats({
      total: records.length,
      posted: records.filter(v => v.posting_status === 'Posted').length,
      editing: records.filter(v => v.editing_status === 'In Progress').length,
      approvalPending: records.filter(v => v.approval_status === 'Pending').length,
    })
  }

  useEffect(() => {
    if (session) {
      fetchDashboardStats()
    }
  }, [session, activePage])

  async function fetchClients() {
    setLoadingClients(true)
    setClientError('')

    const { data, error } = await supabase
      .from('clients')
      .select('*')
      .order('created_at', { ascending: false })

    if (error) {
      setClientError(error.message)
    } else {
      setClients(data || [])
    }

    setLoadingClients(false)
  }

  async function handleLogin(event) {
    event.preventDefault()
    setError('')
    setLoading(true)

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    })

    if (error) setError(error.message)
    setLoading(false)
  }

  async function handleLogout() {
    const { error } = await supabase.auth.signOut()
    if (error) setError(error.message)
  }

  function resetForm() {
    setClientName('')
    setContactPerson('')
    setPhone('')
    setNotes('')
    setEditingClient(null)
    setClientError('')
    setShowForm(false)
  }

  function openAddForm() {
    resetForm()
    setShowForm(true)
  }

  function openEditForm(client) {
    setEditingClient(client)
    setClientName(client.client_name || '')
    setContactPerson(client.contact_person || '')
    setPhone(client.phone || '')
    setNotes(client.notes || '')
    setClientError('')
    setShowForm(true)
  }

  async function saveClient(event) {
    event.preventDefault()
    setClientError('')

    if (!clientName.trim()) {
      setClientError('Client Name is required.')
      return
    }

    setSaving(true)

    const clientData = {
      client_name: clientName.trim(),
      contact_person: contactPerson.trim() || null,
      phone: phone.trim() || null,
      notes: notes.trim() || null,
    }

    let result

    if (editingClient) {
      result = await supabase
        .from('clients')
        .update(clientData)
        .eq('id', editingClient.id)
    } else {
      result = await supabase
        .from('clients')
        .insert({
          ...clientData,
          user_id: session.user.id,
        })
    }

    if (result.error) {
      setClientError(result.error.message)
    } else {
      resetForm()
      await fetchClients()
    }

    setSaving(false)
  }

  async function deleteClient(client) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${client.client_name}"? This action cannot be undone.`
    )

    if (!confirmed) return

    setClientError('')

    const { error } = await supabase
      .from('clients')
      .delete()
      .eq('id', client.id)

    if (error) {
      setClientError(
        error.code === '23503'
          ? 'This client has videos linked to it. Delete or reassign those videos first.'
          : error.message
      )
    } else {
      await fetchClients()
    }
  }

  if (checking) {
    return <div className="auth-loading">Loading TDV Video Manager...</div>
  }

  if (!session) {
    return (
      <div className="login-page">
        <div className="login-card">
          <div className="login-brand">
            <div className="login-logo">TDV</div>
            <div>
              <h2>THE DIGITAL VISION</h2>
              <span>VIDEO MANAGER</span>
            </div>
          </div>

          <div className="login-heading">
            <span className="eyebrow">ADMIN WORKSPACE</span>
            <h1>Welcome back.</h1>
            <p>Sign in to manage your video workspace.</p>
          </div>

          <form className="login-form" onSubmit={handleLogin}>
            <label>Email Address</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              placeholder="Enter your admin email"
              required
            />

            <label>Password</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              placeholder="Enter your password"
              required
            />

            {error && <div className="login-error">{error}</div>}

            <button className="login-submit" disabled={loading}>
              {loading ? 'Signing in...' : 'Sign In to Dashboard →'}
            </button>
          </form>

          <div className="login-footer">Secure Admin Access</div>
        </div>
      </div>
    )
  }

  const filteredClients = clients.filter(client =>
    client.client_name.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className="app">
      
{!isOnline && (
  <div className="offline-banner">
    You're offline. Please check your internet connection.
  </div>
)}

{isOnline && showOnlineBanner && (
  <div className="online-banner">
    You're back online! Internet connection restored.
  </div>
)}

      <aside className={`sidebar ${mobileMenuOpen ? 'mobile-open' : ''}`}>
        <div className="brand">
          <div className="brand-logo">TDV</div>
          <div>
            <h2>THE DIGITAL VISION</h2>
            <span>VIDEO MANAGER</span>
          </div>
        </div>

        <div className="side-label">WORKSPACE</div>

        <nav>
          {['Dashboard', 'All Videos', 'Monthly Records', 'Clients', 'Analytics & Reports'].map(item => (
            <button
              key={item}
              className={`nav-item ${activePage === item ? 'active' : ''}`}
              onClick={() => {
  setActivePage(item)
  setMobileMenuOpen(false)
}}
            >
              <span>
                {item === 'Dashboard' ? '▦' :
                  item === 'All Videos' ? '▤' :
                  item === 'Monthly Records' ? '▣' :
                  item === 'Clients' ? '♙' : '▥'}
              </span>
              {item}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="side-label">SYSTEM</div>
          <button
  className="nav-item"
  onClick={() => {
  setActivePage('Settings')
  setMobileMenuOpen(false)
}}
>
  <span>⚙</span> Settings
</button>

          <div className="profile">
            <div className="avatar">T</div>
            <div className="profile-info">
              <strong>TDV Admin</strong>
              <small>{session.user.email}</small>
            </div>
          </div>
        </div>
      </aside>

      {mobileMenuOpen && (
  <div
    className="mobile-menu-overlay"
    onClick={() => setMobileMenuOpen(false)}
  />
)}

      <main className="main">

<button
  className="mobile-menu-toggle"
  onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
  aria-label="Toggle navigation menu"
  aria-expanded={mobileMenuOpen}
>
  {mobileMenuOpen ? '✕' : '☰'}
</button>

        <header className="topbar">
          <div>
            <div className="breadcrumb">Workspace / {activePage}</div>
            <h1>{activePage}</h1>
          </div>

          <div className="top-right">
            <button className="logout-btn" onClick={handleLogout}>
              ↪ Logout
            </button>
            <div className="top-avatar">T</div>
          </div>
        </header>

        {activePage === 'Dashboard' && (
          <>
            <section className="welcome">
              <div>
                <span className="eyebrow">TDV VIDEO WORKSPACE</span>
                <h2>Welcome to your workspace.</h2>
                <p>Manage your videos, track progress and stay organized.</p>
              </div>
              <button className="primary-btn" onClick={() => setActivePage('Clients')}>
                Manage Clients →
              </button>
            </section>
            <MonthlyTargets user={session.user} />
            <ClientPerformance />

            <section className="stats-grid">
              
{[
  ['Total Videos', dashboardStats.total, '▣'],
  ['Posted', dashboardStats.posted, '✓'],
  ['Editing In Progress', dashboardStats.editing, '◷'],
  ['Approval Pending', dashboardStats.approvalPending, '⌛'],
].map(item => (
  <div className="stat-card" key={item[0]}>
    <div className="stat-top">
      <span>{item[0]}</span>
      <span className="stat-icon">{item[2]}</span>
    </div>
    <h2>{item[1]}</h2>
    <p>All time records</p>
  </div>
))}
            </section>

            <section className="panel recent-panel">
              <div className="panel-heading">
                <div>
                  <h3>Getting Started</h3>
                  <p>Your workspace is ready for its first client.</p>
                </div>
              </div>
              <div className="empty-table">
                <div className="empty-icon">♙</div>
                <h4>No clients added yet</h4>
                <p>Add your first client to start managing video records.</p>
                <button className="secondary-btn" onClick={() => setActivePage('Clients')}>
                  + Add First Client
                </button>
              </div>
            </section>
          </>
          
        )}

        {activePage === 'Clients' && (
          <>
            <section className="welcome">
              <div>
                <span className="eyebrow">CLIENT MANAGEMENT</span>
                <h2>Manage your clients.</h2>
                <p>Keep all your agency video clients organized.</p>
              </div>
              <button className="primary-btn" onClick={openAddForm}>
                + Add New Client
              </button>
            </section>

            <section className="panel clients-panel">
              <div className="panel-heading">
                <div>
                  <h3>All Clients ({clients.length})</h3>
                  <p>Your saved client records</p>
                </div>
                <input
                  className="client-search"
                  placeholder="Search clients..."
                  value={search}
                  onChange={e => setSearch(e.target.value)}
                />
              </div>

              {clientError && !showForm && (
                <div className="login-error">{clientError}</div>
              )}

              {loadingClients ? (
                <div className="empty-table">Loading clients...</div>
              ) : filteredClients.length === 0 ? (
                <div className="empty-table">
                  <div className="empty-icon">♙</div>
                  <h4>{search ? 'No matching clients' : 'No clients added yet'}</h4>
                  <p>
                    {search
                      ? 'Try another client name.'
                      : 'Add your first client to get started.'}
                  </p>
                  {!search && (
                    <button className="secondary-btn" onClick={openAddForm}>
                      + Add Your First Client
                    </button>
                  )}
                </div>
              ) : (
                <div className="client-list">
                  {filteredClients.map(client => (
                    <div className="client-row" key={client.id}>
                      <div className="client-avatar">
                        {client.client_name.charAt(0).toUpperCase()}
                      </div>

                      <div className="client-details">
                        <strong>{client.client_name}</strong>
                        <span>{client.contact_person || 'No contact person added'}</span>
                      </div>

                      <div className="client-phone">
                        {client.phone || 'No phone number'}
                      </div>

                      <div className="client-actions">
                        <button
                          className="edit-client-btn"
                          onClick={() => openEditForm(client)}
                        >
                          Edit
                        </button>
                        <button
                          className="delete-client-btn"
                          onClick={() => deleteClient(client)}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>
          </>
        )}

        
{activePage === 'All Videos' && (
  <Videos user={session.user} />
)}

{activePage === 'Monthly Records' && (
  <MonthlyTargets user={session.user} />
)}
{activePage === 'Analytics & Reports' && (
  <AnalyticsReports />
)}
{activePage === 'Settings' && (
  <Backup user={session.user} />
)}
{activePage !== 'Dashboard' &&
 activePage !== 'Clients' &&
 activePage !== 'All Videos' &&
 activePage !== 'Monthly Records' &&
 activePage !== 'Analytics & Reports' && 
 activePage !== 'Settings' &&(
  <section className="panel empty-table">
    <h4>{activePage} is coming soon</h4>
    <p>We will build this section in the upcoming steps.</p>
  </section>
  
)}


        <footer>
          <span>© 2026 The Digital Vision</span>
          <span>TDV Video Manager • Version 1.0</span>
        </footer>
      </main>

      {showForm && (
        <div className="modal-overlay">
          <form className="client-modal" onSubmit={saveClient}>
            <div className="modal-heading">
              <div>
                <span className="eyebrow">
                  {editingClient ? 'EDIT CLIENT' : 'NEW CLIENT'}
                </span>
                <h2>{editingClient ? 'Update Client' : 'Add New Client'}</h2>
              </div>
              <button type="button" className="modal-close" onClick={resetForm}>
                ×
              </button>
            </div>

            <label>Client Name *</label>
            <input
              value={clientName}
              onChange={e => setClientName(e.target.value)}
              placeholder="Enter client or business name"
              required
            />

            <label>Contact Person</label>
            <input
              value={contactPerson}
              onChange={e => setContactPerson(e.target.value)}
              placeholder="Enter contact person name"
            />

            <label>Mobile Number</label>
            <input
              type="tel"
              value={phone}
              onChange={e => setPhone(e.target.value)}
              placeholder="Enter mobile number"
            />

            <label>Notes</label>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              placeholder="Additional client information..."
              rows="3"
            />

            {clientError && <div className="login-error">{clientError}</div>}

            <div className="modal-actions">
              <button type="button" className="cancel-btn" onClick={resetForm}>
                Cancel
              </button>
              <button className="primary-btn" disabled={saving}>
                {saving
                  ? 'Saving...'
                  : editingClient ? 'Update Client' : 'Save Client'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default App
