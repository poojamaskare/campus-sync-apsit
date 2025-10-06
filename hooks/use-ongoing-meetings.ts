import { useState, useEffect, useCallback } from 'react'

interface OngoingMeeting {
  _id: string
  title: string
  description: string
  startTime: string
  endTime: string
  location: string
  type: string
  creator: {
    _id: string
    name: string
    email: string
    role: string
  }
  attendees: Array<{
    _id: string
    name: string
    email: string
    role: string
    status: 'invited' | 'accepted' | 'declined' | 'away'
  }>
  progress: {
    elapsed: number // minutes elapsed
    total: number // total duration in minutes
    percentage: number // percentage complete
  }
}

export function useOngoingMeetings(refreshInterval = 30000) { // 30 seconds default
  const [ongoingMeetings, setOngoingMeetings] = useState<OngoingMeeting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchOngoingMeetings = useCallback(async () => {
    try {
      const response = await fetch('/api/meetings/ongoing')
      if (!response.ok) {
        throw new Error('Failed to fetch ongoing meetings')
      }

      const data = await response.json()
      setOngoingMeetings(data.ongoingMeetings || [])
      setError(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchOngoingMeetings()

    // Set up auto-refresh interval
    const interval = setInterval(fetchOngoingMeetings, refreshInterval)

    return () => clearInterval(interval)
  }, [fetchOngoingMeetings, refreshInterval])

  return {
    ongoingMeetings,
    loading,
    error,
    refetch: fetchOngoingMeetings,
    count: ongoingMeetings.length
  }
}