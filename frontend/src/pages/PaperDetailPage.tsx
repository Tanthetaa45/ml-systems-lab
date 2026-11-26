import { useParams } from 'react-router'

import { PagePlaceholder } from '@/components/layout/PagePlaceholder'

export function PaperDetailPage() {
  const { slug = '' } = useParams()
  return <PagePlaceholder title={`Paper: ${slug}`} milestone="Milestone 4" />
}
