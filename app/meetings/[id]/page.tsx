import { Suspense } from "react"
import MeetingViewClient from "./page-client"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

interface MeetingViewPageProps {
  params: Promise<{ id: string }>
}

export default async function MeetingViewPage({ params }: MeetingViewPageProps) {
  const { id } = await params

  return (
    <Suspense 
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <MeetingViewClient meetingId={id} />
    </Suspense>
  )
}