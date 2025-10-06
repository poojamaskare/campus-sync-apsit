"use client"

import React, { useState } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  User,
  CheckCircle,
  XCircle,
  Clock3
} from "lucide-react"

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
}

interface MeetingInvitationCardProps {
  meeting: Meeting
  currentUserId: string
  onResponseUpdate: () => void
}

export default function MeetingInvitationCard({ 
  meeting, 
  currentUserId, 
  onResponseUpdate 
}: MeetingInvitationCardProps) {
  const [isUpdating, setIsUpdating] = useState(false)

  // Find current user's attendance record
  const currentAttendee = meeting.attendees.find(
    attendee => attendee.userId === currentUserId
  )

  const formatDateTime = (dateTime: string | Date) => {
    const date = new Date(dateTime)
    return {
      date: date.toLocaleDateString('en-US', { 
        weekday: 'short',
        month: 'short', 
        day: 'numeric',
        year: 'numeric'
      }),
      time: date.toLocaleTimeString('en-US', { 
        hour: 'numeric', 
        minute: '2-digit',
        hour12: true 
      })
    }
  }

  const handleResponse = async (response: 'accepted' | 'declined') => {
    if (!currentAttendee) return

    setIsUpdating(true)
    try {
      const res = await fetch(`/api/meetings/${meeting._id}/respond`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          response,
          userId: currentUserId
        }),
      })

      if (!res.ok) {
        throw new Error('Failed to update response')
      }

      onResponseUpdate()
    } catch (error) {
      console.error('Error updating meeting response:', error)
    } finally {
      setIsUpdating(false)
    }
  }

  const getStatusBadge = (status: string) => {
    switch (status) {
      case 'accepted':
        return (
          <Badge className="bg-green-100 text-green-800 border-green-200">
            <CheckCircle className="w-3 h-3 mr-1" />
            Accepted
          </Badge>
        )
      case 'declined':
        return (
          <Badge className="bg-red-100 text-red-800 border-red-200">
            <XCircle className="w-3 h-3 mr-1" />
            Declined
          </Badge>
        )
      default:
        return (
          <Badge className="bg-yellow-100 text-yellow-800 border-yellow-200">
            <Clock3 className="w-3 h-3 mr-1" />
            Pending
          </Badge>
        )
    }
  }

  const { date, time } = formatDateTime(meeting.dateTime)
  const now = new Date()
  const startTime = new Date(meeting.dateTime)
  const endTime = new Date(startTime.getTime() + (meeting.duration * 60 * 1000))
  const isUpcoming = now < startTime
  const canRespond = currentAttendee?.status === 'invited' && isUpcoming

  return (
    <Card className="w-full">
      <CardHeader className="pb-4">
        <div className="flex items-start justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg font-semibold">{meeting.title}</CardTitle>
            <CardDescription className="text-sm text-gray-600">
              {meeting.description}
            </CardDescription>
          </div>
          <div className="flex flex-col items-end gap-2">
            {getStatusBadge(currentAttendee?.status || 'invited')}
            <Badge variant="outline" className="text-xs">
              {meeting.type}
            </Badge>
          </div>
        </div>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Meeting Details */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="flex items-center space-x-2">
            <Calendar className="w-4 h-4 text-gray-500" />
            <span>{date}</span>
          </div>
          
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-gray-500" />
            <span>{time} ({meeting.duration} min)</span>
          </div>

          {meeting.location && (
            <div className="flex items-center space-x-2">
              <MapPin className="w-4 h-4 text-gray-500" />
              <span>{meeting.location}</span>
            </div>
          )}

          <div className="flex items-center space-x-2">
            <Users className="w-4 h-4 text-gray-500" />
            <span>{meeting.attendees.length} attendees</span>
          </div>
        </div>

        {/* Creator */}
        <div className="flex items-center space-x-2 text-sm">
          <User className="w-4 h-4 text-gray-500" />
          <span>Organized by <span className="font-medium">
            {meeting.creator?.name || 'Faculty'}
          </span></span>
        </div>

        {/* Response Buttons */}
        {canRespond && (
          <div className="flex gap-2 pt-2 border-t">
            <Button
              onClick={() => handleResponse('accepted')}
              disabled={isUpdating}
              className="flex-1 bg-green-600 hover:bg-green-700"
              size="sm"
            >
              {isUpdating ? 'Updating...' : 'Accept'}
            </Button>
            <Button
              onClick={() => handleResponse('declined')}
              disabled={isUpdating}
              variant="outline"
              className="flex-1 border-red-200 text-red-600 hover:bg-red-50"
              size="sm"
            >
              {isUpdating ? 'Updating...' : 'Decline'}
            </Button>
          </div>
        )}

        {/* Response Date */}
        {currentAttendee?.responseDate && currentAttendee.status !== 'invited' && (
          <div className="text-xs text-gray-500 pt-2 border-t">
            Response sent on {new Date(currentAttendee.responseDate).toLocaleDateString()}
          </div>
        )}
      </CardContent>
    </Card>
  )
}