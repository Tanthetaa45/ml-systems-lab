import { useParams } from 'react-router'

import { PagePlaceholder } from '@/components/layout/PagePlaceholder'

export function ExperimentDetailPage() {
  const { id = '' } = useParams()
  return <PagePlaceholder title={`Experiment ${id}`} milestone="Milestone 4" />
}
