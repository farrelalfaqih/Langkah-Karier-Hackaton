import { permanentRedirect } from 'next/navigation'

export default function LegacyCareerGuideIndexPage() {
  permanentRedirect('/blog')
}
