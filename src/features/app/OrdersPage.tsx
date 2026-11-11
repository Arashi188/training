import { Link, useParams } from 'react-router-dom'
import { useLmsStore } from '../../store/useLmsStore'
import { formatDate, formatNGN } from '../../lib/format'
import { useTitle } from '../../lib/titles'

export function OrdersPage(){
  useTitle('Orders')
  const orders = useLmsStore(s=>s.orders)
  return <div><h1 className="text-2xl sm:text-3xl font-semibold mb-4">Orders</h1>
    {orders.length===0 ? <div className="bg-white border border-slate-200 rounded-xl p-8 text-center text-slate-600">No orders yet.</div>
    : <div className="bg-white border border-slate-200 rounded-xl divide-y divide-slate-200">{orders.map(o=> <Link key={o.id} to={`/orders/${o.id}`} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 p-4 hover:bg-slate-50"><div><p className="font-medium">{formatDate(o.date)}</p><p className="text-sm text-slate-600">{o.items.map(i=>i.title).join(', ')}</p></div><div className="text-sm sm:text-right"><p className="font-semibold">{formatNGN(o.total)}</p><p className="text-emerald-700">Completed</p></div></Link>)}</div>}
  </div>
}

export function OrderReceiptPage(){
  const { id } = useParams()
  const order = useLmsStore(s=>s.orders.find(o=>o.id===id))
  useTitle(order?`Receipt ${order.id}`:'Receipt')
  if(!order) return <div>Receipt not found. <Link to="/orders" className="text-indigo-700 underline">Back to orders</Link></div>
  return <div className="max-w-2xl mx-auto"><div className="bg-white border border-slate-200 rounded-xl p-6 print:shadow-none print:border-0">
    <div className="flex items-start justify-between mb-6"><div><h1 className="text-2xl font-semibold">Receipt</h1><p className="text-slate-600">Order {order.id}</p><p className="text-slate-600">{formatDate(order.date)}</p></div><span className="text-xs px-2 py-1 rounded bg-slate-100 text-slate-700">Demo receipt</span></div>
    <div className="mb-4 text-sm text-slate-700"><p><strong>Billed to:</strong> {order.customer.name} ({order.customer.email})</p><p><strong>Method:</strong> {order.method}</p></div>
    <table className="w-full text-sm mb-4"><thead><tr className="text-left border-b border-slate-200"><th className="py-2">Item</th><th className="py-2 text-right">Price</th></tr></thead><tbody>{order.items.map(i=> <tr key={i.courseId} className="border-b border-slate-100"><td className="py-2">{i.title}</td><td className="py-2 text-right">{formatNGN(i.priceNGN)}</td></tr>)}</tbody></table>
    <div className="ml-auto max-w-xs space-y-1 text-sm"><div className="flex justify-between"><span>Subtotal</span><span>{formatNGN(order.subtotal)}</span></div>{order.discount>0 && <div className="flex justify-between text-emerald-700"><span>Discount {order.couponCode?`(${order.couponCode})`:''}</span><span>-{formatNGN(order.discount)}</span></div>}<div className="flex justify-between font-semibold text-base border-t border-slate-200 pt-1"><span>Total</span><span>{formatNGN(order.total)}</span></div></div>
    <div className="mt-6 flex gap-2 print:hidden"><button onClick={()=>window.print()} className="h-10 px-4 rounded-lg bg-indigo-600 text-white hover:bg-indigo-700">Print</button><Link to="/orders" className="h-10 px-4 inline-flex items-center rounded-lg border border-slate-300 hover:bg-slate-50">Back</Link></div>
  </div></div>
}
