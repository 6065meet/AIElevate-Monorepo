import { DisplayValue } from '@/service-design-system'

interface PatientIdDisplayProps {
  value: string | null | undefined
}

export function PatientIdDisplay({ value }: PatientIdDisplayProps) {
  return <DisplayValue value={value} name="code" />
}

export default PatientIdDisplay
