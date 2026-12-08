
import { useRef, useState } from 'react'
import { supabase } from './supabase'

function Backup({ user }) {
  const [loading, setLoading] = useState(false)
  const [restoring, setRestoring] = useState(false)
  const [message, setMessage] = useState('')
  const fileRef = useRef(null)

  async function downloadBackup() {
    setLoading(true)
    setMessage('')

    try {
      const [clientsResult, videosResult, targetsResult] =
        await Promise.all([
          supabase.from('clients').select('*'),
          supabase.from('videos').select('*'),
          supabase.from('client_monthly_targets').select('*')
        ])

      const error =
        clientsResult.error ||
        videosResult.error ||
        targetsResult.error

      if (error) throw error

      const backupData = {
        app: 'TDV Video Manager',
        backupDate: new Date().toISOString(),
        userId: user.id,
        clients: clientsResult.data || [],
        videos: videosResult.data || [],
        monthlyTargets: targetsResult.data || []
      }

      const blob = new Blob(
        [JSON.stringify(backupData, null, 2)],
        { type: 'application/json' }
      )

      const url = URL.createObjectURL(blob)
      const link = document.createElement('a')

      link.href = url
      link.download = `TDV-Backup-${new Date().toISOString().slice(0, 10)}.json`

      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      URL.revokeObjectURL(url)

      setMessage('Backup downloaded successfully.')
    } catch (error) {
      setMessage(error.message || 'Backup failed.')
    }

    setLoading(false)
  }

  async function restoreBackup(event) {
    const file = event.target.files?.[0]
    if (!file) return

    const confirmed = window.confirm(
      'Restore this backup? Existing records with matching IDs will be updated. Other records will remain unchanged.'
    )

    if (!confirmed) {
      event.target.value = ''
      return
    }

    setRestoring(true)
    setMessage('')

    try {
      const backup = JSON.parse(await file.text())

      if (
        backup.app !== 'TDV Video Manager' ||
        backup.userId !== user.id ||
        !Array.isArray(backup.clients) ||
        !Array.isArray(backup.videos) ||
        !Array.isArray(backup.monthlyTargets)
      ) {
        throw new Error('Invalid backup file or account mismatch.')
      }

      const validClients = backup.clients.every(
        item => item.id && item.client_name
      )

      const validVideos = backup.videos.every(
        item => item.id && item.client_id && item.video_title
      )

      const validTargets = backup.monthlyTargets.every(
        item => item.id && item.client_id && item.target_month
      )

      if (!validClients || !validVideos || !validTargets) {
        throw new Error('Backup contains incomplete records.')
      }

      const clients = backup.clients.map(item => ({
        ...item,
        user_id: user.id
      }))

      const videos = backup.videos.map(item => ({
        ...item,
        user_id: user.id
      }))

      const targets = backup.monthlyTargets.map(item => ({
        ...item,
        user_id: user.id
      }))

      if (clients.length > 0) {
        const { error } = await supabase
          .from('clients')
          .upsert(clients, { onConflict: 'id' })

        if (error) throw error
      }

      if (videos.length > 0) {
        const { error } = await supabase
          .from('videos')
          .upsert(videos, { onConflict: 'id' })

        if (error) throw error
      }

      if (targets.length > 0) {
        const { error } = await supabase
          .from('client_monthly_targets')
          .upsert(targets, {
            onConflict: 'client_id,target_month'
          })

        if (error) throw error
      }

      setMessage('Backup restored successfully. Please refresh the app.')
    } catch (error) {
      setMessage(error.message || 'Restore failed.')
    }

    setRestoring(false)
    event.target.value = ''
  }

  return (
    <section className="panel backup-panel">
      <div className="panel-heading">
        <div>
          <span className="eyebrow">DATA SECURITY</span>
          <h3>Data Backup & Restore</h3>
          <p>Protect your clients, videos and monthly targets.</p>
        </div>
      </div>

      <div className="backup-content">
        <div className="backup-icon">↓</div>
        <div>
          <h4>Download Complete Backup</h4>
          <p>
            Save all clients, video records and monthly targets
            in one JSON file.
          </p>
        </div>

        <button
          className="primary-btn"
          onClick={downloadBackup}
          disabled={loading || restoring}
        >
          {loading ? 'Preparing Backup...' : 'Download Backup'}
        </button>
      </div>

      <div className="backup-content">
        <div className="backup-icon">↑</div>
        <div>
          <h4>Restore Previous Backup</h4>
          <p>
            Select a TDV backup JSON file to restore its records.
            Existing records are not deleted.
          </p>
        </div>

        <button
          className="secondary-btn"
          onClick={() => fileRef.current?.click()}
          disabled={loading || restoring}
        >
          {restoring ? 'Restoring...' : 'Choose Backup File'}
        </button>

        <input
          ref={fileRef}
          type="file"
          accept=".json,application/json"
          onChange={restoreBackup}
          style={{ display: 'none' }}
        />
      </div>

      {message && (
        <div className="login-error">{message}</div>
      )}
    </section>
  )
}

export default Backup
