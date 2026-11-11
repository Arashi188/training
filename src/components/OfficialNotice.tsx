import { brand, officialNotice } from '../config/brand'

export function OfficialNotice({ className='' }: { className?: string }) {
  return <div className={`border border-amber-300 bg-amber-50 text-amber-950 rounded-xl p-4 ${className}`} role="note">
    <p className="font-semibold mb-1">Official Notice</p>
    <p className="text-sm leading-relaxed">{officialNotice}</p>
    <p className="text-sm leading-relaxed mt-2">{brand.accreditationDisclosure}</p>
  </div>
}
