import { useEffect } from 'react'
import { brand } from '../config/brand'

export function useTitle(title: string) {
  useEffect(() => {
    document.title = title ? `${title} · ${brand.shortName}` : brand.shortName
  }, [title])
}
