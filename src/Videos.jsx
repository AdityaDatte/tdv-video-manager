
import { useEffect, useState } from 'react'
import { supabase } from './supabase'

const initialForm = {
  client_id: '',
  video_title: '',
  description: '',
  shoot_date: '',
  shoot_status: 'Pending',
  editing_status: 'Pending',
  approval_status: 'Pending',
  posting_status: 'Pending',
  video_link: '',
  notes: '',
}

function Videos({ user }) {
  const [videos, setVideos] = useState([])
  const [clients, setClients] = useState([])
  const [form, setForm] = useState(initialForm)
  const [showForm, setShowForm] = useState(false)
  const [editingVideoId, setEditingVideoId] = useState(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [clientFilter, setClientFilter] = useState('All')
  const [monthFilter, setMonthFilter] = useState('All')

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    setLoading(true)
    setError('')

    const [clientResult, videoResult] = await Promise.all([
      supabase
        .from('clients')
        .select('id, client_name')
        .order('client_name'),

      supabase
        .from('videos')
        .select('*, clients(client_name)')
        .order('created_at', { ascending: false }),
    ])

    if (clientResult.error) {
      setError(clientResult.error.message)
    } else {
      setClients(clientResult.data || [])
    }

    if (videoResult.error) {
      setError(videoResult.error.message)
    } else {
      setVideos(videoResult.data || [])
    }

    setLoading(false)
  }

  function updateField(event) {
    const { name, value } = event.target
    setForm(previous => ({
      ...previous,
      [name]: value,
    }))
  }

  function openForm() {
    setForm(initialForm)
    setEditingVideoId(null)
    setError('')
    setShowForm(true)
  }

  async function saveVideo(event) {
    event.preventDefault()
    setError('')

    if (!form.client_id) {
      setError('Please select a client.')
      return
    }

    if (!form.video_title.trim()) {
      setError('Video title is required.')
      return
    }

    setSaving(true)

    const videoData = {
      ...form,
      user_id: user.id,
      video_title: form.video_title.trim(),
      description: form.description.trim() || null,
      shoot_date: form.shoot_date || null,
      video_link: form.video_link.trim() || null,
      notes: form.notes.trim() || null,
    }

    const { error } = await supabase
      .from('videos')
      .insert(videoData)

    if (error) {
      setError(error.message)
    } else {
      setForm(initialForm)
      setShowForm(false)
      await loadData()
    }

    setSaving(false)
  }

  async function editVideo(video) {
    setForm({
      client_id: video.client_id || '',
      video_title: video.video_title || '',
      description: video.description || '',
      shoot_date: video.shoot_date || '',
      shoot_status: video.shoot_status || 'Pending',
      editing_status: video.editing_status || 'Pending',
      approval_status: video.approval_status || 'Pending',
      posting_status: video.posting_status || 'Pending',
      video_link: video.video_link || '',
      notes: video.notes || '',
    })

    setEditingVideoId(video.id)
    setError('')
    setShowForm(true)
  }

  async function updateVideo(event) {
    event.preventDefault()
    setError('')

    if (!form.client_id || !form.video_title.trim()) {
      setError('Please select a client and enter video title.')
      return
    }

    setSaving(true)

    const videoData = {
      client_id: form.client_id,
      video_title: form.video_title.trim(),
      description: form.description.trim() || null,
      shoot_date: form.shoot_date || null,
      shoot_status: form.shoot_status,
      editing_status: form.editing_status,
      approval_status: form.approval_status,
      posting_status: form.posting_status,
      video_link: form.video_link.trim() || null,
      notes: form.notes.trim() || null,
    }

    const { error } = await supabase
      .from('videos')
      .update(videoData)
      .eq('id', editingVideoId)
      .eq('user_id', user.id)

    if (error) {
      setError(error.message)
    } else {
      setShowForm(false)
      setEditingVideoId(null)
      setForm(initialForm)
      await loadData()
    }

    setSaving(false)
  }

  async function deleteVideo(video) {
    const confirmed = window.confirm(
      `Are you sure you want to delete "${video.video_title}"?`
    )

    if (!confirmed) return

    const { error } = await supabase
      .from('videos')
      .delete()
      .eq('id', video.id)
      .eq('user_id', user.id)

    if (error) {
      setError(error.message)
      return
    }

    await loadData()
  }

  const filteredVideos = videos.filter(video => {
    const matchesSearch =
      video.video_title.toLowerCase().includes(search.toLowerCase()) ||
      (video.clients?.client_name || '').toLowerCase().includes(search.toLowerCase())

    const matchesClient =
      clientFilter === 'All' || video.client_id === clientFilter

    const matchesMonth =
      monthFilter === 'All' ||
      (video.shoot_date && video.shoot_date.startsWith(monthFilter))

    return matchesSearch && matchesClient && matchesMonth
  })

function exportVideos() {
  const headers = [
    'Client Name',
    'Video Title',
    'Description',
    'Shoot Date',
    'Shoot Status',
    'Editing Status',
    'Approval Status',
    'Posting Status',
    'Video Link',
    'Notes'
  ]

  const rows = filteredVideos.map(video => [
    video.clients?.client_name || 'Unknown Client',
    video.video_title,
    video.description,
    video.shoot_date,
    video.shoot_status,
    video.editing_status,
    video.approval_status,
    video.posting_status,
    video.video_link,
    video.notes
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
  link.download = 'TDV-All-Video-Records.csv'

  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)

  URL.revokeObjectURL(url)
}

  function statusClass(status) {
    return status.toLowerCase().replaceAll(' ', '-')
  }

  return (
    <div className="videos-page">

      <section className="welcome">
        <div>
          <span className="eyebrow">VIDEO MANAGEMENT</span>
          <h2>Manage your videos.</h2>
          <p>Track every video from shoot to final posting.</p>
        </div>

        <button className="primary-btn" onClick={openForm}>
          + Add New Video
        </button>
      </section>

      <section className="video-summary">
        <div className="video-summary-card">
          <span>Total Videos</span>
          <strong>{videos.length}</strong>
        </div>
        <div className="video-summary-card">
          <span>Shoot Completed</span>
          <strong>{videos.filter(v => v.shoot_status === 'Completed').length}</strong>
        </div>
        <div className="video-summary-card">
          <span>Editing Completed</span>
          <strong>{videos.filter(v => v.editing_status === 'Completed').length}</strong>
        </div>
        <div className="video-summary-card">
          <span>Posted</span>
          <strong>{videos.filter(v => v.posting_status === 'Posted').length}</strong>
        </div>
      </section>

      <section className="panel videos-panel">
        <div className="panel-heading">
          <div>
            <h3>All Video Records ({filteredVideos.length})</h3>
            <p>Search and manage your video records</p>
          </div>

<div className="panel-heading">
  <div>
    <h3>All Video Records ({filteredVideos.length})</h3>
    <p>Search and manage your video records</p>
  </div>

  <button
    className="secondary-btn"
    onClick={exportVideos}
    disabled={filteredVideos.length === 0}
  >
    ↓ Export Records
  </button>
</div>

        </div>

        <div className="video-filters">
          <input
            className="client-search"
            placeholder="Search video or client..."
            value={search}
            onChange={e => setSearch(e.target.value)}
          />

          <select
            value={clientFilter}
            onChange={e => setClientFilter(e.target.value)}
          >
            <option value="All">All Clients</option>
            {clients.map(client => (
              <option key={client.id} value={client.id}>
                {client.client_name}
              </option>
            ))}
          </select>

          <input
            type="month"
            value={monthFilter === 'All' ? '' : monthFilter}
            onChange={e => setMonthFilter(e.target.value || 'All')}
          />
        </div>

        {loading ? (
          <div className="empty-table">Loading video records...</div>
        ) : filteredVideos.length === 0 ? (
          <div className="empty-table">
            <div className="empty-icon">▤</div>
            <h4>No videos found</h4>
            <p>Add your first video record to get started.</p>
            {videos.length === 0 && (
              <button className="secondary-btn" onClick={openForm}>
                + Add Your First Video
              </button>
            )}
          </div>
        ) : (
          <div className="video-record-list">
            {filteredVideos.map(video => (
              <article className="video-record" key={video.id}>
                <div className="video-record-top">
                  <div>
                    <span className="video-client-name">
                      {video.clients?.client_name || 'Unknown Client'}
                    </span>
                    <h3>{video.video_title}</h3>
                    <p>{video.description || 'No description added.'}</p>
                  </div>

                  <span className="video-date">
                    {video.shoot_date || 'Date not set'}
                  </span>
                </div>

                <div className="video-status-grid">
                  <div>
                    <small>Shoot</small>
                    <span className={`status-tag ${statusClass(video.shoot_status)}`}>
                      {video.shoot_status}
                    </span>
                  </div>
                  <div>
                    <small>Editing</small>
                    <span className={`status-tag ${statusClass(video.editing_status)}`}>
                      {video.editing_status}
                    </span>
                  </div>
                  <div>
                    <small>Approval</small>
                    <span className={`status-tag ${statusClass(video.approval_status)}`}>
                      {video.approval_status}
                    </span>
                  </div>
                  <div>
                    <small>Posting</small>
                    <span className={`status-tag ${statusClass(video.posting_status)}`}>
                      {video.posting_status}
                    </span>
                  </div>
                </div>

                {video.video_link && (
                  <a
                    className="video-link"
                    href={video.video_link}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open Video Link ↗
                  </a>
                )}

                {video.notes && (
                  <p className="video-notes">Notes: {video.notes}</p>
                )}

  <div className="video-card-actions">
    <button
      type="button"
      className="secondary-btn"
      onClick={() => editVideo(video)}
    >
      Edit Video
    </button>

    <button
      type="button"
      className="delete-btn"
      onClick={() => deleteVideo(video)}
    >
      Delete
    </button>
  </div>

              </article>
            ))}
          </div>
        )}
      </section>

      {showForm && (
        <div className="modal-overlay">
          <form
  className="video-modal"
  onSubmit={editingVideoId ? updateVideo : saveVideo}
>
            <div className="modal-heading">
              <div>
                <span className="eyebrow">NEW VIDEO RECORD</span>
                <h2>{editingVideoId ? 'Edit Video' : 'Add New Video'}</h2>
              </div>
              <button
                type="button"
                className="modal-close"
                onClick={() => setShowForm(false)}
              >
                ×
              </button>
            </div>

            {clients.length === 0 ? (
              <div className="login-error">
                No clients available. Please add a client first.
              </div>
            ) : (
              <>
                <label>Client Name *</label>
                <select
                  name="client_id"
                  value={form.client_id}
                  onChange={updateField}
                  required
                >
                  <option value="">Select Client</option>
                  {clients.map(client => (
                    <option key={client.id} value={client.id}>
                      {client.client_name}
                    </option>
                  ))}
                </select>

                <label>Video Title *</label>
                <input
                  name="video_title"
                  value={form.video_title}
                  onChange={updateField}
                  placeholder="Enter video title"
                  required
                />

                <label>Description</label>
                <textarea
                  name="description"
                  value={form.description}
                  onChange={updateField}
                  placeholder="Enter video description"
                  rows="2"
                />

                <label>Shoot Date</label>
                <input
                  type="date"
                  name="shoot_date"
                  value={form.shoot_date}
                  onChange={updateField}
                />

                <div className="video-form-divider">PRODUCTION TRACKING</div>

                <label>Shoot Status</label>
                <select name="shoot_status" value={form.shoot_status} onChange={updateField}>
                  <option>Pending</option>
                  <option>Completed</option>
                </select>

                <label>Editing Status</label>
                <select name="editing_status" value={form.editing_status} onChange={updateField}>
                  <option>Pending</option>
                  <option>In Progress</option>
                  <option>Completed</option>
                </select>

                <label>Approval Status</label>
                <select name="approval_status" value={form.approval_status} onChange={updateField}>
                  <option>Pending</option>
                  <option>Approved</option>
                  <option>Changes Required</option>
                </select>

                <label>Posting Status</label>
                <select name="posting_status" value={form.posting_status} onChange={updateField}>
                  <option>Pending</option>
                  <option>Posted</option>
                </select>

                <div className="video-form-divider">ADDITIONAL DETAILS</div>

                <label>Video Link</label>
                <input
                  type="url"
                  name="video_link"
                  value={form.video_link}
                  onChange={updateField}
                  placeholder="https://..."
                />

                <label>Internal Notes</label>
                <textarea
                  name="notes"
                  value={form.notes}
                  onChange={updateField}
                  placeholder="Add internal notes..."
                  rows="3"
                />
              </>
            )}

            {error && <div className="login-error">{error}</div>}

            <div className="modal-actions">
              <button
                type="button"
                className="cancel-btn"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>
              <button
                className="primary-btn"
                disabled={saving || clients.length === 0}
              >
{saving ? 'Saving...' : editingVideoId ? 'Update Video' : 'Save Video'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Videos
