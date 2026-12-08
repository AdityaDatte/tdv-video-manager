
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

function MonthlyTargets({ user }) {
  const [clients, setClients] = useState([])
  const [targets, setTargets] = useState({})
  const [videoCounts, setVideoCounts] = useState({})
  const [month, setMonth] = useState(() => {
    const now = new Date()
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
  })
  const [loading, setLoading] = useState(true)
  const [savingId, setSavingId] = useState(null)
  const [message, setMessage] = useState('')

  useEffect(() => {
    loadTargets()
  }, [month])

  async function loadTargets() {
    setLoading(true)
    setMessage('')

    const startDate = `${month}-01`
    const [clientResult, targetResult, videoResult] = await Promise.all([
      supabase
        .from('clients')
        .select('id, client_name')
        .order('client_name'),

      supabase
        .from('client_monthly_targets')
        .select('client_id, target_videos')
        .eq('target_month', startDate),

      supabase
        .from('videos')
        .select('client_id, shoot_date')
        .gte('shoot_date', startDate)
        .lt('shoot_date', getNextMonth(month))
    ])

    if (clientResult.error || targetResult.error || videoResult.error) {
      setMessage(
        clientResult.error?.message ||
        targetResult.error?.message ||
        videoResult.error?.message
      )
      setLoading(false)
      return
    }

    setClients(clientResult.data || [])

    const targetMap = {}
    ;(targetResult.data || []).forEach(item => {
      targetMap[item.client_id] = item.target_videos
    })
    setTargets(targetMap)

    const countMap = {}
    ;(videoResult.data || []).forEach(video => {
      countMap[video.client_id] = (countMap[video.client_id] || 0) + 1
    })
    setVideoCounts(countMap)

    setLoading(false)
  }

  function getNextMonth(value) {
    const [year, monthNumber] = value.split('-').map(Number)
    return `${monthNumber === 12 ? year + 1 : year}-${String(monthNumber === 12 ? 1 : monthNumber + 1).padStart(2, '0')}-01`
  }

  async function saveTarget(clientId) {
    setSavingId(clientId)
    setMessage('')

    const target = Number(targets[clientId] ?? 4)

    if (!Number.isInteger(target) || target < 0) {
      setMessage('Please enter a valid target.')
      setSavingId(null)
      return
    }

    const { error } = await supabase
      .from('client_monthly_targets')
      .upsert({
        user_id: user.id,
        client_id: clientId,
        target_month: `${month}-01`,
        target_videos: target,
      }, {
        onConflict: 'client_id,target_month'
      })

    if (error) {
      setMessage(error.message)
    } else {
      setMessage('Monthly target saved successfully.')
      await loadTargets()
    }

    setSavingId(null)
  }

  const totalTarget = clients.reduce(
    (sum, client) => sum + Number(targets[client.id] ?? 4), 0
  )

  const totalVideos = Object.values(videoCounts).reduce(
    (sum, count) => sum + count, 0
  )

  return (
    <section className="panel monthly-targets-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">CLIENT PERFORMANCE</span>
          <h3>Monthly Video Targets</h3>
          <p>Track monthly video commitments for every client.</p>
        </div>

        <input
          type="month"
          value={month}
          onChange={event => setMonth(event.target.value)}
        />
      </div>

      {message && <div className="login-error">{message}</div>}

      {loading ? (
        <div className="empty-table">Loading monthly targets...</div>
      ) : clients.length === 0 ? (
        <div className="empty-table">
          No clients found. Add a client first.
        </div>
      ) : (
        <>
          <div className="monthly-target-summary">
            <div>
              <span>Total Monthly Target</span>
              <strong>{totalTarget}</strong>
            </div>
            <div>
              <span>Videos Added</span>
              <strong>{totalVideos}</strong>
            </div>
            <div>
              <span>Clients</span>
              <strong>{clients.length}</strong>
            </div>
          </div>

          <div className="monthly-target-list">
            {clients.map(client => {
              const target = Number(targets[client.id] ?? 4)
              const completed = videoCounts[client.id] || 0
              const progress = target > 0
                ? Math.min((completed / target) * 100, 100)
                : 0

              return (
                <article className="monthly-target-card" key={client.id}>
                  <div className="monthly-target-card-heading">
                    <div>
                      <h4>{client.client_name}</h4>
                      <span>
                        {completed} of {target} videos added
                      </span>
                    </div>

                    <div className="target-input-group">
                      <label>Monthly Target</label>
                      <input
                        type="number"
                        min="0"
                        value={targets[client.id] ?? 4}
                        onChange={event => setTargets(previous => ({
                          ...previous,
                          [client.id]: event.target.value
                        }))}
                      />
                      <button
                        className="secondary-btn"
                        type="button"
                        disabled={savingId === client.id}
                        onClick={() => saveTarget(client.id)}
                      >
                        {savingId === client.id ? 'Saving...' : 'Save'}
                      </button>
                    </div>
                  </div>

                  <div className="target-progress-track">
                    <div
                      className="target-progress-fill"
                      style={{ width: `${progress}%` }}
                    />
                  </div>

                  <div className="target-progress-footer">
                    <span>{Math.round(progress)}% completed</span>
                    <span>
                      {Math.max(target - completed, 0)} videos remaining
                    </span>
                  </div>
                </article>
              )
            })}
          </div>
        </>
      )}
    </section>
  )
}

export default MonthlyTargets
