import { Suspense } from "react"
import MeetingCreateClient from "./page-client"
import { LoadingSpinner } from "@/components/ui/loading-spinner"

export default function MeetingCreatePage() {
  return (
    <Suspense 
      fallback={
        <div className="min-h-screen flex items-center justify-center">
          <LoadingSpinner size="lg" />
        </div>
      }
    >
      <MeetingCreateClient />
    </Suspense>
  )
}