
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function AnalyticsReports() {
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })

  const [clients, setClients] = useState([])
  const [videos, setVideos] = useState([])
  const [targets, setTargets] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadReport()
  }, [month])

  function getNextMonth(value) {
    const [year, monthNumber] = value.split('-').map(Number)

    const nextYear = monthNumber === 12 ? year + 1 : year
    const nextMonth = monthNumber === 12 ? 1 : monthNumber + 1

    return `${nextYear}-${String(nextMonth).padStart(2, '0')}-01`
  }

  async function loadReport() {
    setLoading(true)
    setError('')

    const startDate = `${month}-01`
    const endDate = getNextMonth(month)

    const [clientResult, videoResult, targetResult] = await Promise.all([
      supabase
        .from('clients')
        .select('id, client_name')
        .order('client_name'),

      supabase
        .from('videos')
        .select(`
          id,
          client_id,
          video_title,
          shoot_date,
          shoot_status,
          editing_status,
          approval_status,
          posting_status
        `)
        .gte('shoot_date', startDate)
        .lt('shoot_date', endDate),

      supabase
        .from('client_monthly_targets')
        .select('client_id, target_videos')
        .eq('target_month', startDate)
    ])

    if (clientResult.error || videoResult.error || targetResult.error) {
      setError(
        clientResult.error?.message ||
        videoResult.error?.message ||
        targetResult.error?.message
      )
      setLoading(false)
      return
    }

    const targetMap = {}

    ;(targetResult.data || []).forEach(item => {
      targetMap[item.client_id] = item.target_videos
    })

    setClients(clientResult.data || [])
    setVideos(videoResult.data || [])
    setTargets(targetMap)
    setLoading(false)
  }

  const totalVideos = videos.length

  const postedVideos = videos.filter(
    video => video.posting_status === 'Posted'
  ).length

  const editingVideos = videos.filter(
    video => video.editing_status === 'In Progress'
  ).length

  const pendingApproval = videos.filter(
    video => video.approval_status === 'Pending'
  ).length

  const clientReports = clients.map(client => {
    const clientVideos = videos.filter(
      video => video.client_id === client.id
    )

    const target = Number(targets[client.id] ?? 4)

    const posted = clientVideos.filter(
      video => video.posting_status === 'Posted'
    ).length

    const editing = clientVideos.filter(
      video => video.editing_status === 'In Progress'
    ).length

    return {
      id: client.id,
      name: client.client_name,
      target,
      total: clientVideos.length,
      posted,
      editing,
      remaining: Math.max(target - clientVideos.length, 0),
      progress: target > 0
        ? Math.min((clientVideos.length / target) * 100, 100)
        : 0
    }
  })


function exportReport() {
  const headers = [
    'Client Name',
    'Monthly Target',
    'Videos Added',
    'Videos Posted',
    'Editing In Progress',
    'Videos Remaining',
    'Progress (%)'
  ]

  const rows = clientReports.map(client => [
    client.name,
    client.target,
    client.total,
    client.posted,
    client.editing,
    client.remaining,
    Math.round(client.progress)
  ])

  const escapeCSV = value =>
    `"${String(value ?? '').replaceAll('"', '""')}"`

  const csvContent = [
    headers.map(escapeCSV).join(','),
    ...rows.map(row => row.map(escapeCSV).join(','))
  ].join('\n')

  const blob = new Blob(
    ['\uFEFF' + csvContent],
    { type: 'text/csv;charset=utf-8;' }
  )

  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')

  link.href = url
  link.download = `TDV-Monthly-Report-${month}.csv`

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}


  return (
    <div className="analytics-page">

      <section className="welcome">
        <div>
          <span className="eyebrow">BUSINESS INSIGHTS</span>
          <h2>Analytics & Reports</h2>
          <p>Track monthly video production and client performance.</p>
        </div>

        <input
          type="month"
          value={month}
          onChange={event => setMonth(event.target.value)}
        />
      </section>

      {error && <div className="login-error">{error}</div>}

      {loading ? (
        <div className="panel empty-table">
          Loading monthly report...
        </div>
      ) : (
        <>
          <section className="analytics-summary">
            <div className="stat-card">
              <span>Total Videos</span>
              <h2>{totalVideos}</h2>
              <p>Selected month</p>
            </div>

            <div className="stat-card">
              <span>Videos Posted</span>
              <h2>{postedVideos}</h2>
              <p>Successfully posted</p>
            </div>

            <div className="stat-card">
              <span>Editing In Progress</span>
              <h2>{editingVideos}</h2>
              <p>Currently in editing</p>
            </div>

            <div className="stat-card">
              <span>Approval Pending</span>
              <h2>{pendingApproval}</h2>
              <p>Waiting for approval</p>
            </div>
          </section>

          <section className="panel analytics-report-panel">
            
<div className="panel-heading">
  <div>
    <span className="eyebrow">CLIENT PERFORMANCE</span>
    <h3>Monthly Client Report</h3>
    <p>Target versus actual video records.</p>
  </div>

  <button
    className="secondary-btn"
    onClick={exportReport}
    disabled={loading || clientReports.length === 0}
  >
    ↓ Export CSV
  </button>
</div>


            {clientReports.length === 0 ? (
              <div className="empty-table">
                No client records available.
              </div>
            ) : (
              <div className="analytics-table-wrapper">
                <table className="analytics-table">
                  <thead>
                    <tr>
                      <th>Client</th>
                      <th>Target</th>
                      <th>Videos</th>
                      <th>Posted</th>
                      <th>Editing</th>
                      <th>Remaining</th>
                      <th>Progress</th>
                    </tr>
                  </thead>

                  <tbody>
                    {clientReports.map(client => (
                      <tr key={client.id}>
                        <td>{client.name}</td>
                        <td>{client.target}</td>
                        <td>{client.total}</td>
                        <td>{client.posted}</td>
                        <td>{client.editing}</td>
                        <td>{client.remaining}</td>
                        <td>
                          {Math.round(client.progress)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}
    </div>
  )
}

export default AnalyticsReports
