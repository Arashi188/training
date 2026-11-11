import { useEffect, useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { waLink } from '../../config/brand'

export function WhatsAppButton() {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    const footer = document.getElementById('site-footer')
    if (!footer || typeof IntersectionObserver === 'undefined') return
    const obs = new IntersectionObserver((entries) => {
      setHidden(entries.some((e) => e.isIntersecting))
    }, { threshold: 0.05 })
    obs.observe(footer)
    return () => obs.disconnect()
  }, [])
  return (
    <a href={waLink()} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp" className={`hidden md:flex fixed bottom-5 right-5 z-40 h-14 w-14 rounded-full bg-emerald-500 hover:bg-emerald-600 text-white shadow-lg items-center justify-center transition-opacity ${hidden ? 'opacity-0 pointer-events-none' : 'opacity-100'}`}>
      <MessageCircle />
    </a>
  )
}
