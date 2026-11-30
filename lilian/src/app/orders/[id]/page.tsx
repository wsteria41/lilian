'use client'

import { useState, useEffect } from 'react'
import Link from 'next/link'
import { useParams, useRouter } from 'next/navigation'
import { API } from '../../lib/api'

const STEPS = [
  { key: 'pending', label: 'Хүлээн авсан' },
  { key: 'preparing', label: 'Бэлдэж байна' },
  { key: 'shipping', label: 'Хүргэж байна' },
  { key: 'delivered', label: 'Хүргэгдсэн' },
]

export default function OrderDetailPage() {
  const { id } = useParams()
  const router = useRouter()
  const [order, setOrder] = useState<any>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const token = localStorage.getItem('token')
    if (!token) {
      localStorage.setItem('redirectAfterLogin', `/orders/${id}`)
      router.push('/auth')
      return
    }
    fetch(`${API}/orders/${id}`, { headers: { Authorization: `Bearer ${token}` } })
      .then(async (res) => {
        const data = await res.json()
        if (res.status === 401) {
          localStorage.removeItem('token')
          localStorage.removeItem('user')
          router.push('/auth')
          return
        }
        if (!res.ok) throw new Error(data.error || 'Алдаа гарлаа')
        setOrder(data)
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false))
  }, [id, router])

  if (loading) {
    return (
      <div className="pt-16 min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-lily-rose border-t-transparent rounded-full animate-spin" />
      </div>
    )
  }

  if (error || !order) {
    return (
      <div className="pt-16 min-h-screen flex flex-col items-center justify-center gap-4 text-lily-muted">
        <p>{error || 'Захиалга олдсонгүй'}</p>
        <Link href="/account" className="text-lily-rose text-sm font-semibold hover:underline">
          ← Миний захиалгууд
        </Link>
      </div>
    )
  }

  const cancelled = order.status === 'cancelled'
  const current = STEPS.findIndex((s) => s.key === order.status)
  const shipping = Number(order.shipping_fee || 0)
  const itemsTotal = Number(order.total_price) - shipping

  return (
    <div className="pt-16 min-h-screen bg-lily-blush">
      <div className="max-w-4xl mx-auto px-6 py-10">
        <Link href="/account" className="text-sm text-lily-muted hover:text-lily-rose">
          ← Миний захиалгууд
        </Link>
        <div className="flex flex-wrap items-end justify-between gap-2 mt-3 mb-8">
          <h1 className="font-display text-3xl text-lily-text">Захиалга #{order.id}</h1>
          <span className="text-sm text-lily-muted">
            {new Date(order.created_at).toLocaleDateString('en-CA')}
          </span>
        </div>

        {/* Төлөв */}
        <div className="bg-white rounded-3xl p-7 mb-5">
          {cancelled ? (
            <p className="text-sm text-gray-500">Энэ захиалга цуцлагдсан.</p>
          ) : (
            <div className="flex items-center">
              {STEPS.map((s, i) => (
                <div key={s.key} className="flex-1 flex flex-col items-center relative">
                  {i > 0 && (
                    <div className={`absolute top-3 right-1/2 w-full h-0.5 ${i <= current ? 'bg-lily-rose' : 'bg-lily-border'}`} />
                  )}
                  <div
                    className={`relative z-10 w-6 h-6 rounded-full flex items-center justify-center text-[11px] ${
                      i <= current ? 'bg-lily-rose text-white' : 'bg-lily-border text-white'
                    }`}
                  >
                    {i <= current ? '✓' : ''}
                  </div>
                  <span className={`mt-2 text-[11px] text-center ${i <= current ? 'text-lily-text font-semibold' : 'text-lily-muted'}`}>
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid md:grid-cols-3 gap-5 items-start">
          {/* Бараа */}
          <div className="md:col-span-2 bg-white rounded-3xl p-7">
            <h2 className="font-display text-xl text-lily-text mb-4">Бараа</h2>
            <div className="space-y-4">
              {order.items.map((it: any) => (
                <div key={it.id} className="flex gap-4 items-center">
                  <div className="w-16 h-20 rounded-xl overflow-hidden bg-lily-blush shrink-0">
                    {it.image && <img src={it.image} alt="" className="w-full h-full object-cover" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-semibold text-lily-text">{it.name}</p>
                    <p className="text-xs text-lily-muted">
                      {[it.color, it.size].filter(Boolean).join(' · ')} · ×{it.quantity}
                    </p>
                  </div>
                  <span className="text-sm font-semibold">
                    {(Number(it.price) * it.quantity).toLocaleString()}₮
                  </span>
                </div>
              ))}
            </div>
            <div className="h-px bg-lily-border my-5" />
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <span className="text-lily-muted">Барааны дүн</span>
                <span>{itemsTotal.toLocaleString()}₮</span>
              </div>
              <div className="flex justify-between">
                <span className="text-lily-muted">Хүргэлт</span>
                <span>{shipping === 0 ? 'Үнэгүй' : `${shipping.toLocaleString()}₮`}</span>
              </div>
              <div className="flex justify-between font-semibold text-base pt-1">
                <span>Нийт</span>
                <span className="text-lily-rose">{Number(order.total_price).toLocaleString()}₮</span>
              </div>
            </div>
          </div>

          {/* Хүргэлт, төлбөр */}
          <div className="space-y-5">
            <div className="bg-white rounded-3xl p-6 text-sm">
              <h3 className="font-display text-lg text-lily-text mb-3">Хүргэлт</h3>
              <p className="text-lily-text">{order.delivery?.address}</p>
              {order.delivery?.phone && <p className="text-lily-muted mt-1">Утас: {order.delivery.phone}</p>}
              {order.delivery?.note && <p className="text-lily-muted mt-1">Тайлбар: {order.delivery.note}</p>}
            </div>
            <div className="bg-white rounded-3xl p-6 text-sm">
              <h3 className="font-display text-lg text-lily-text mb-3">Төлбөр</h3>
              <p className="text-lily-text">
                {order.payment_method === 'transfer' ? 'Дансаар шилжүүлэх' : 'Хүргэлтээр бэлнээр'}
              </p>
              <span
                className={`inline-block mt-2 text-[11px] font-semibold px-3 py-1 rounded-full ${
                  order.payment_status === 'paid' ? 'bg-green-50 text-green-600' : 'bg-amber-50 text-amber-600'
                }`}
              >
                {order.payment_status === 'paid' ? 'Төлсөн' : 'Төлөөгүй'}
              </span>
              {order.payment_method === 'transfer' && order.payment_status !== 'paid' && (
                <p className="text-xs text-lily-muted mt-3">
                  Гүйлгээний утга дээр <b>#{order.id}</b> гэж бичнэ үү.
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}