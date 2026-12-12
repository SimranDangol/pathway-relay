import { useEffect, useState } from 'react'
import './App.css'
import type { Referral, ReferralSummary } from './types'

const API = 'http://localhost:3000'

function App() {
  const [referral, setReferral] = useState<Referral | null>(null)
  const [loading, setLoading] = useState(false)
  const [createModalOpen, setCreateModalOpen] = useState(false)

  useEffect(() => {
    fetch(`${API}/referrals`)
      .then((response) => response.json())
      .then((referrals: ReferralSummary[]) => {
        if (referrals.length > 0) {
          return fetch(`${API}/referrals/${referrals[0].id}`)
        }
        return null
      })
      .then((response) => (response ? response.json() : null))
      .then((latest) => latest && setReferral(latest))
      .catch(() => undefined)
  }, [])

  async function createReferral() {
    setLoading(true)
    try {
      const response = await fetch(`${API}/referrals`, { method: 'POST' })
      setReferral(await response.json())
      setCreateModalOpen(false)
    } finally {
      setLoading(false)
    }
  }

  function closeCreateModal() {
    if (!loading) setCreateModalOpen(false)
  }

  async function send(simulateLostResponse: boolean) {
    if (!referral) return
    setLoading(true)
    try {
      const response = await fetch(`${API}/referrals/${referral.id}/deliver`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ simulateLostResponse }),
      })
      setReferral(await response.json())
    } finally {
      setLoading(false)
    }
  }

  const attempts = referral?.attempts ?? []
  const lastAttempt = attempts[attempts.length - 1]
  const canSend = referral !== null && attempts.length === 0
  const canRetry = lastAttempt?.status === 'TIMED_OUT'

  return (
    <main>
      <header>
        <p className="eyebrow">Referral delivery reliability demo</p>
        <h1>Pathway Relay</h1>
      </header>

      <section className="actions">
        <button onClick={() => setCreateModalOpen(true)} disabled={loading}>
          Create referral
        </button>
        <button
          onClick={() => send(true)}
          disabled={!canSend || loading}
          className="primary"
        >
          Send — simulate lost response
        </button>
        <button
          onClick={() => send(false)}
          disabled={!canRetry || loading}
        >
          Retry
        </button>
      </section>

      {referral ? (
        <section className="content">
          <div className="summary">
            <div>
              <span>Referral</span>
              <strong>{referral.patientReference}</strong>
            </div>
            <div>
              <span>Status</span>
              <strong>{referral.status}</strong>
            </div>
            <div>
              <span>Partner receipts</span>
              <strong className="receipt-count">
                {referral.partnerReceiptCount}
              </strong>
            </div>
          </div>

          <h2>Delivery attempts</h2>
          <div className="timeline">
            {referral.attempts.length === 0 ? (
              <p className="empty">No delivery attempts yet.</p>
            ) : (
              referral.attempts.map((attempt) => (
                <article key={attempt.attemptNumber} className={attempt.status.toLowerCase()}>
                  <div className="attempt-number">#{attempt.attemptNumber}</div>
                  <div>
                    <strong>{attempt.status}</strong>
                    {attempt.partnerResponse && (
                      <p>Partner response: {attempt.partnerResponse}</p>
                    )}
                    {attempt.errorMessage && <p>{attempt.errorMessage}</p>}
                  </div>
                </article>
              ))
            )}
          </div>
        </section>
      ) : (
        <p className="empty">Create a referral to begin.</p>
      )}

      {createModalOpen && (
        <div className="modal-backdrop" role="presentation" onMouseDown={closeCreateModal}>
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="create-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <div className="modal-heading">
              <p className="modal-kicker">New referral</p>
              <h2 id="create-modal-title">Create a synthetic referral?</h2>
            </div>
            <p className="modal-copy">
              This creates demo-only synthetic data using an automatically generated PAT-### reference.
              No real patient or clinical information is used.
            </p>
            <div className="modal-actions">
              <button type="button" onClick={closeCreateModal} disabled={loading}>
                Cancel
              </button>
              <button
                type="button"
                className="primary"
                onClick={createReferral}
                disabled={loading}
              >
                {loading ? 'Creating...' : 'Create referral'}
              </button>
            </div>
          </section>
        </div>
      )}
    </main>
  )
}

export default App
