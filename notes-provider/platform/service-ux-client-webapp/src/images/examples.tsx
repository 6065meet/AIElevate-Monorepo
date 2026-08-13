/**
 * Real-World Examples: Type-Safe Image Paths
 * Copy these patterns into your components.
 */

import React from 'react'
import type { PayerImagePath } from '@/src/images'
import { isPayerImagePath, payersImagePaths } from '@/src/images'

// ============================================================================
// Example 1: Basic Component
// ============================================================================

interface PayerLogoProps {
  logoPath: PayerImagePath  // ✅ Type-safe + autocomplete
  alt: string
}

export function PayerLogo({ logoPath, alt }: PayerLogoProps) {
  return <img src={logoPath} alt={alt} className="w-12 h-12 object-contain" />
}

// Usage:
// <PayerLogo logoPath="/images/payers/Aetna.png" alt="Aetna" />  ✅ Valid
// <PayerLogo logoPath="/images/payers/Invalid.png" alt="?" />    ❌ Error

// ============================================================================
// Example 2: Type-Safe Data Models
// ============================================================================

interface Payer {
  id: string
  name: string
  logo: PayerImagePath  // ✅ Validated at compile-time
}

const payers: Payer[] = [
  { id: '1', name: 'Aetna', logo: '/images/payers/Aetna.png' },
  { id: '2', name: 'UnitedHealthcare', logo: '/images/payers/UnitedHealthcare.png' }
]

// ============================================================================
// Example 3: Runtime Validation (for API data)
// ============================================================================

function SafePayerLogo({ logoPath, alt }: { logoPath: string, alt: string }) {
  if (!isPayerImagePath(logoPath)) {
    return <div className="w-12 h-12 bg-gray-200" />  // Fallback
  }
  return <PayerLogo logoPath={logoPath} alt={alt} />  // Now type-safe
}

// ============================================================================
// Example 4: List All Available Images
// ============================================================================

export function PayerDropdown() {
  const [selected, setSelected] = React.useState<PayerImagePath | null>(null)
  
  return (
    <select onChange={(e) => {
      const val = e.target.value
      if (isPayerImagePath(val)) setSelected(val)
    }}>
      {payersImagePaths.map(path => (
        <option key={path} value={path}>
          {path.split('/').pop()?.replace('.png', '')}
        </option>
      ))}
    </select>
  )
}

export { payers }
