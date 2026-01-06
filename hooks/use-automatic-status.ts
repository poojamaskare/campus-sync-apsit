import { useState, useEffect, useCallback } from 'react'
import { useUser } from './use-app-data'

export function useAutomaticStatus() {
  const { user } = useUser()
  const [automaticStatus, setAutomaticStatus] = useState<'online' | 'busy'>('online')
  const [loading, setLoading] = useState(true)

  const calculateStatus = useCallback(async () => {
    if (!user) return

    try {
      setLoading(true)
      const now = new Date()

      // Check for ongoing meetings the user has accepted
      const meetingsResponse = await fetch('/api/meetings/ongoing')
      if (meetingsResponse.ok) {
        const { ongoingMeetings } = await meetingsResponse.json()
        
        // Check if user is in any ongoing meeting they've accepted
        const userInMeeting = ongoingMeetings.some((meeting: any) =>
          meeting.attendees.some((attendee: any) => 
            attendee._id === user._id && attendee.status === 'accepted'
          )
        )

        if (userInMeeting) {
          setAutomaticStatus('busy')
          setLoading(false)
          return
        }
      }

      // Check for ongoing lectures/timetable sessions
      const currentDay = now.toLocaleDateString('en-US', { weekday: 'long' }).toLowerCase()
      const currentTime = now.toTimeString().substring(0, 5) // HH:MM format

      const timetablesResponse = await fetch('/api/timetables')
      if (timetablesResponse.ok) {
        const { timetables } = await timetablesResponse.json()
        
        // Check if user is conducting any lecture right now
        const userInLecture = timetables.some((timetable: any) => {
          if (!timetable.schedule) return false
          
          return timetable.schedule.some((session: any) => {
            // Check if this session is assigned to the current user
            const isUserAssigned = session.facultyId === user._id || 
                                 session.faculty?._id === user._id

            if (!isUserAssigned) return false

            // Check if session is happening today
            const sessionDay = session.day?.toLowerCase()
            if (sessionDay !== currentDay) return false

            // Check if current time is within session time
            const sessionStart = session.startTime
            const sessionEnd = session.endTime

            if (sessionStart && sessionEnd) {
              return currentTime >= sessionStart && currentTime <= sessionEnd
            }

            return false
          })
        })

        if (userInLecture) {
          setAutomaticStatus('busy')
          setLoading(false)
          return
        }
      }

      // If not in meeting or lecture, user is online
      setAutomaticStatus('online')
    } catch (error) {
      console.error('Error calculating automatic status:', error)
      setAutomaticStatus('online') // Default to online on error
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    if (user) {
      calculateStatus()
      
      // Recalculate status every minute
      const interval = setInterval(calculateStatus, 60000)
      
      return () => clearInterval(interval)
    }
  }, [calculateStatus, user])

  return {
    automaticStatus,
    loading,
    recalculate: calculateStatus
  }
}