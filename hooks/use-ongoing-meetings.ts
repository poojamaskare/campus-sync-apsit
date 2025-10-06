import { useState, useEffect, useCallback } from 'react'import { useState, useEffect, useCallback } from 'react'



interface OngoingMeeting {interface OngoingMeeting {

  _id: string  _id: string

  title: string  title: string

  description?: string  description: string

  dateTime: Date  startTime: string

  duration: number  endTime: string

  location?: string  location: string

  type: string  type: string

  status: string  creator: {

  creator?: {    _id: string

    _id: string    name: string

    name: string    email: string

    email: string    role: string

  }  }

  attendees: Array<{  attendees: Array<{

    userId: string    _id: string

    status: 'invited' | 'accepted' | 'declined'    name: string

    responseDate?: Date    email: string

    user?: {    role: string

      _id: string    status: 'away'

      name: string  }>

      email: string  progress: {

      role: string    elapsed: number // minutes elapsed

    }    total: number // total duration in minutes

  }>    percentage: number // percentage complete

  progress?: {  }

    percentage: number}

    elapsed: number

    total: numberexport function useOngoingMeetings(refreshInterval = 30000) { // 30 seconds default

  }  const [ongoingMeetings, setOngoingMeetings] = useState<OngoingMeeting[]>([])

}  const [loading, setLoading] = useState(true)

  const [error, setError] = useState<string | null>(null)

export function useOngoingMeetings(refreshInterval = 30000) {

  const [ongoingMeetings, setOngoingMeetings] = useState<OngoingMeeting[]>([])  const fetchOngoingMeetings = useCallback(async () => {

  const [loading, setLoading] = useState(true)    try {

  const [error, setError] = useState<string | null>(null)      const response = await fetch('/api/meetings/ongoing')

      if (!response.ok) {

  const fetchOngoingMeetings = useCallback(async () => {        throw new Error('Failed to fetch ongoing meetings')

    try {      }

      setLoading(true)

      setError(null)      const data = await response.json()

            setOngoingMeetings(data.ongoingMeetings || [])

      const response = await fetch('/api/meetings/ongoing')      setError(null)

      if (!response.ok) {    } catch (err) {

        throw new Error('Failed to fetch ongoing meetings')      setError(err instanceof Error ? err.message : 'Unknown error')

      }    } finally {

            setLoading(false)

      const data = await response.json()    }

      setOngoingMeetings(data.meetings || [])  }, [])

    } catch (err) {

      setError(err instanceof Error ? err.message : 'Unknown error')  useEffect(() => {

      console.error('Error fetching ongoing meetings:', err)    fetchOngoingMeetings()

    } finally {

      setLoading(false)    // Set up auto-refresh interval

    }    const interval = setInterval(fetchOngoingMeetings, refreshInterval)

  }, [])

    return () => clearInterval(interval)

  useEffect(() => {  }, [fetchOngoingMeetings, refreshInterval])

    fetchOngoingMeetings()

      return {

    // Set up refresh interval    ongoingMeetings,

    const interval = setInterval(fetchOngoingMeetings, refreshInterval)    loading,

        error,

    return () => clearInterval(interval)    refetch: fetchOngoingMeetings,

  }, [fetchOngoingMeetings, refreshInterval])    count: ongoingMeetings.length

  }

  const refetch = useCallback(() => {}
    fetchOngoingMeetings()
  }, [fetchOngoingMeetings])

  return {
    ongoingMeetings,
    loading,
    error,
    refetch
  }
}