import { useState, useEffect, useCallback } from 'react'

interface MeetingAttendee {
  userId: string
  status: 'invited' | 'accepted' | 'declined'
  responseDate?: Date | null
  user?: {
    _id: string
    name: string
    email: string
    role: string
  }
}

interface Meeting {
  _id: string
  title: string
  description: string
  dateTime: string | Date
  duration: number
  location: string
  type: string
  attendees: MeetingAttendee[]
  creator?: {
    _id: string
    name: string
    email: string
  }
  createdBy: string
  organizationId: string
}

interface CreateMeetingData {
  title: string
  description?: string
  dateTime: string
  duration?: number
  location?: string
  type?: string
  attendees?: Array<{ userId: string }>
}

interface UpdateMeetingData extends Partial<CreateMeetingData> {
  _id: string
}

export function useMeetings(status?: 'upcoming' | 'completed', limit?: number) {
  const [meetings, setMeetings] = useState<Meeting[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchMeetings = useCallback(async () => {
    try {
      setLoading(true)
      setError(null)

      const params = new URLSearchParams()
      if (status) params.append('status', status)
      if (limit) params.append('limit', limit.toString())

      const response = await fetch(`/api/meetings?${params.toString()}`)
      if (!response.ok) {
        throw new Error('Failed to fetch meetings')
      }

      const data = await response.json()
      setMeetings(data.meetings || [])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      console.error('Error fetching meetings:', err)
    } finally {
      setLoading(false)
    }
  }, [status, limit])

  const createMeeting = useCallback(async (meetingData: CreateMeetingData) => {
    try {
      const response = await fetch('/api/meetings', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(meetingData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to create meeting')
      }

      const data = await response.json()
      
      // Refresh meetings list
      await fetchMeetings()
      
      return data.meeting
    } catch (err) {
      console.error('Error creating meeting:', err)
      throw err
    }
  }, [fetchMeetings])

  const updateMeeting = useCallback(async (meetingData: UpdateMeetingData) => {
    try {
      const { _id, ...updateData } = meetingData
      const response = await fetch(`/api/meetings/${_id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updateData),
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to update meeting')
      }

      const data = await response.json()
      
      // Refresh meetings list
      await fetchMeetings()
      
      return data.meeting
    } catch (err) {
      console.error('Error updating meeting:', err)
      throw err
    }
  }, [fetchMeetings])

  const deleteMeeting = useCallback(async (meetingId: string) => {
    try {
      const response = await fetch(`/api/meetings/${meetingId}`, {
        method: 'DELETE',
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || 'Failed to delete meeting')
      }

      // Refresh meetings list
      await fetchMeetings()
      
      return true
    } catch (err) {
      console.error('Error deleting meeting:', err)
      throw err
    }
  }, [fetchMeetings])

  const refetch = useCallback(() => {
    return fetchMeetings()
  }, [fetchMeetings])

  useEffect(() => {
    fetchMeetings()
  }, [fetchMeetings])

  return {
    meetings,
    loading,
    error,
    refetch,
    createMeeting,
    updateMeeting,
    deleteMeeting
  }
}

// Hook for fetching a single meeting
export function useMeeting(meetingId: string) {
  const [meeting, setMeeting] = useState<Meeting | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchMeeting = useCallback(async () => {
    if (!meetingId) return

    try {
      setLoading(true)
      setError(null)

      const response = await fetch(`/api/meetings/${meetingId}`)
      if (!response.ok) {
        throw new Error('Failed to fetch meeting')
      }

      const data = await response.json()
      setMeeting(data.meeting || null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unknown error')
      console.error('Error fetching meeting:', err)
    } finally {
      setLoading(false)
    }
  }, [meetingId])

  useEffect(() => {
    fetchMeeting()
  }, [fetchMeeting])

  return {
    meeting,
    loading,
    error,
    refetch: fetchMeeting
  }
}