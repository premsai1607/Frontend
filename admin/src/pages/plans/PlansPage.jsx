import { useEffect, useState } from 'react'
import { createPlan, deletePlan, listPlans, updatePlan } from '../../api/plans'

const emptyForm = {
  name: '',
  slug: '',
  description: '',
  priceMonthly: '0',
  priceYearly: '0',
  currency: 'INR',
  features: '',
  maxReminders: '',
  isActive: true,
  isPopular: false,
  sortOrder: '0',
}

function toForm(plan) {
  return {
    name: plan.name,
    slug: plan.slug,
    description: plan.description || '',
    priceMonthly: String(plan.priceMonthly),
    priceYearly: String(plan.priceYearly),
    currency: plan.currency,
    features: (plan.features || []).join('\n'),
    maxReminders: plan.maxReminders == null ? '' : String(plan.maxReminders),
    isActive: plan.isActive,
    isPopular: plan.isPopular,
    sortOrder: String(plan.sortOrder),
  }
}

function toPayload(form) {
  return {
    name: form.name.trim(),
    slug: form.slug.trim().toLowerCase(),
    description: form.description.trim(),
    priceMonthly: Number(form.priceMonthly),
    priceYearly: Number(form.priceYearly),
    currency: form.currency.trim().toUpperCase() || 'INR',
    features: form.features,
    maxReminders: form.maxReminders === '' ? null : Number(form.maxReminders),
    isActive: form.isActive,
    isPopular: form.isPopular,
    sortOrder: Number(form.sortOrder || 0),
  }
}

function money(plan) {
  const monthly = Number(plan.priceMonthly)
  if (monthly === 0) return 'Free'
  return `${plan.currency} ${monthly}/mo`
}

export default function PlansPage() {
  const [plans, setPlans] = useState(null)
  const [form, setForm] = useState(emptyForm)
  const [editingId, setEditingId] = useState(null)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const load = () =>
    listPlans()
      .then(setPlans)
      .catch((err) => setError(err.message || 'Could not load plans'))

  useEffect(() => {
    let active = true
    listPlans()
      .then((data) => {
        if (active) setPlans(data)
      })
      .catch((err) => {
        if (active) setError(err.message || 'Could not load plans')
      })
    return () => {
      active = false
    }
  }, [])

  const resetForm = () => {
    setEditingId(null)
    setForm(emptyForm)
  }

  const onChange = (key, value) => {
    setForm((current) => {
      const next = { ...current, [key]: value }
      if (key === 'name' && !editingId) {
        next.slug = value
          .trim()
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, '-')
          .replace(/^-|-$/g, '')
      }
      return next
    })
  }

  const onSubmit = async (event) => {
    event.preventDefault()
    setError('')
    setSaving(true)
    try {
      const payload = toPayload(form)
      if (editingId) await updatePlan(editingId, payload)
      else await createPlan(payload)
      await load()
      resetForm()
    } catch (err) {
      setError(err.message || 'Could not save the plan')
    } finally {
      setSaving(false)
    }
  }

  const onEdit = (plan) => {
    setEditingId(plan.id)
    setForm(toForm(plan))
  }

  const onDelete = async (plan) => {
    if (!window.confirm(`Delete ${plan.name}?`)) return
    setError('')
    try {
      await deletePlan(plan.id)
      if (editingId === plan.id) resetForm()
      await load()
    } catch (err) {
      setError(err.message || 'Could not delete the plan')
    }
  }

  return (
    <div className="page">
      <header className="page-header">
        <div>
          <p className="date-label">Billing</p>
          <h1>Subscription plans</h1>
          <p className="muted">
            {plans ? `${plans.length} plans in the catalog` : 'Loading plans…'}
          </p>
        </div>
      </header>

      {error ? <p className="form-error">{error}</p> : null}

      <div className="plans-layout">
        <section className="panel plan-form-panel">
          <h2>{editingId ? 'Edit plan' : 'New plan'}</h2>
          <form className="plan-form" onSubmit={onSubmit}>
            <label>
              Name
              <input value={form.name} onChange={(e) => onChange('name', e.target.value)} required />
            </label>
            <label>
              Slug
              <input value={form.slug} onChange={(e) => onChange('slug', e.target.value)} required />
            </label>
            <label className="full">
              Description
              <input
                value={form.description}
                onChange={(e) => onChange('description', e.target.value)}
              />
            </label>
            <label>
              Monthly price
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceMonthly}
                onChange={(e) => onChange('priceMonthly', e.target.value)}
                required
              />
            </label>
            <label>
              Yearly price
              <input
                type="number"
                min="0"
                step="0.01"
                value={form.priceYearly}
                onChange={(e) => onChange('priceYearly', e.target.value)}
                required
              />
            </label>
            <label>
              Currency
              <input
                value={form.currency}
                onChange={(e) => onChange('currency', e.target.value)}
                maxLength={3}
                required
              />
            </label>
            <label>
              Sort order
              <input
                type="number"
                min="0"
                value={form.sortOrder}
                onChange={(e) => onChange('sortOrder', e.target.value)}
              />
            </label>
            <label>
              Max reminders
              <input
                type="number"
                min="1"
                value={form.maxReminders}
                onChange={(e) => onChange('maxReminders', e.target.value)}
                placeholder="Unlimited"
              />
            </label>
            <label className="full">
              Features
              <textarea
                rows={5}
                value={form.features}
                onChange={(e) => onChange('features', e.target.value)}
                placeholder={'One feature per line'}
              />
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(e) => onChange('isActive', e.target.checked)}
              />
              Active
            </label>
            <label className="check">
              <input
                type="checkbox"
                checked={form.isPopular}
                onChange={(e) => onChange('isPopular', e.target.checked)}
              />
              Popular
            </label>
            <div className="form-actions full">
              <button type="submit" disabled={saving}>
                {saving ? 'Saving…' : editingId ? 'Update plan' : 'Create plan'}
              </button>
              {editingId ? (
                <button type="button" className="ghost" onClick={resetForm}>
                  Cancel
                </button>
              ) : null}
            </div>
          </form>
        </section>

        <section className="panel">
          <h2>Catalog</h2>
          {plans?.length ? (
            <div className="plan-grid">
              {plans.map((plan) => (
                <article key={plan.id} className={`plan-card${plan.isPopular ? ' popular' : ''}`}>
                  <div className="plan-card-top">
                    <div>
                      <strong>{plan.name}</strong>
                      <span>@{plan.slug}</span>
                    </div>
                    <p>{money(plan)}</p>
                  </div>
                  {plan.description ? <p className="plan-copy">{plan.description}</p> : null}
                  <ul>
                    {(plan.features || []).map((feature) => (
                      <li key={feature}>{feature}</li>
                    ))}
                  </ul>
                  <div className="plan-meta">
                    <small>{plan.isActive ? 'Active' : 'Hidden'}</small>
                    <small>
                      {plan.maxReminders == null ? 'Unlimited reminders' : `${plan.maxReminders} reminders`}
                    </small>
                    <small>{plan.currency} {Number(plan.priceYearly)}/yr</small>
                  </div>
                  <div className="plan-actions">
                    <button type="button" className="ghost" onClick={() => onEdit(plan)}>
                      Edit
                    </button>
                    <button type="button" className="danger" onClick={() => onDelete(plan)}>
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="empty">{plans ? 'No plans yet.' : 'Loading plans…'}</p>
          )}
        </section>
      </div>
    </div>
  )
}
