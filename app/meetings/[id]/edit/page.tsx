import { Suspense } from "react"
import MeetingEditClient from "./page-client"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

interface MeetingEditPageProps {
  params: Promise<{ id: string }>
}

export default async function MeetingEditPage({ params }: MeetingEditPageProps) {
  const { id } = await params

  return (
    <Suspense 
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <MeetingEditClient meetingId={id} />
    </Suspense>
  )
}