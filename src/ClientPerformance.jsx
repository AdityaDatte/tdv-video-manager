
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function ClientPerformance() {
  const [records, setRecords] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  useEffect(() => {
    loadPerformance()
  }, [])

  async function loadPerformance() {
    setLoading(true)
    setError('')

    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const startDate = `${year}-${month}-01`

    const nextMonth = new Date(year, now.getMonth() + 1, 1)
    const endDate = `${nextMonth.getFullYear()}-${String(
      nextMonth.getMonth() + 1
    ).padStart(2, '0')}-01`

    const [clientResult, videoResult, targetResult] = await Promise.all([
      supabase
        .from('clients')
        .select('id, client_name')
        .order('client_name'),

      supabase
        .from('videos')
        .select('client_id, shoot_date, posting_status, editing_status')
        .gte('shoot_date', startDate)
        .lt('shoot_date', endDate),

      supabase
        .from('client_monthly_targets')
        .select('client_id, target_videos')
        .eq('target_month', startDate),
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

    const videos = videoResult.data || []
    const targets = targetResult.data || []

    const result = (clientResult.data || []).map(client => {
      const clientVideos = videos.filter(
        video => video.client_id === client.id
      )

      const targetRecord = targets.find(
        item => item.client_id === client.id
      )

      const target = targetRecord?.target_videos ?? 4
      const total = clientVideos.length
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
        total,
        posted,
        editing,
        progress: target > 0
          ? Math.min((total / target) * 100, 100)
          : 0,
      }
    })

    setRecords(result)
    setLoading(false)
  }

  return (
    <section className="panel client-performance-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">CLIENT OVERVIEW</span>
          <h3>Client-wise Performance</h3>
          <p>Monthly video production and posting progress.</p>
        </div>
      </div>

      {loading ? (
        <div className="empty-table">Loading performance...</div>
      ) : error ? (
        <div className="login-error">{error}</div>
      ) : records.length === 0 ? (
        <div className="empty-table">No clients available yet.</div>
      ) : (
        <div className="client-performance-list">
          {records.map(client => (
            <article className="client-performance-card" key={client.id}>
              <div className="performance-card-top">
                <div>
                  <h4>{client.name}</h4>
                  <span>
                    {client.total} / {client.target} Videos
                  </span>
                </div>

                <strong>{Math.round(client.progress)}%</strong>
              </div>

              <div className="target-progress-track">
                <div
                  className="target-progress-fill"
                  style={{ width: `${client.progress}%` }}
                />
              </div>

              <div className="performance-card-stats">
                <span>Posted: <strong>{client.posted}</strong></span>
                <span>Editing: <strong>{client.editing}</strong></span>
                <span>
                  Remaining: <strong>{Math.max(client.target - client.total, 0)}</strong>
                </span>
              </div>
            </article>
          ))}
        </div>
      )}
    </section>
  )
}

export default ClientPerformance
