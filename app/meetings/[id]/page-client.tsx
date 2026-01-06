"use client"

import React, { useState } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { 
  Video, 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  Edit,
  ArrowLeft,
  User,
  CheckCircle,
  XCircle,
  Clock3,
  Trash2
} from "lucide-react"
import Link from "next/link"
import { useRouter } from "next/navigation"
import DashboardLayout from "@/components/dashboard-layout"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import { LoadingSpinner } from "@/components/ui/loading-spinner"
import { useUser } from "@/hooks/use-app-data"
import { useMeeting, useMeetings } from "@/hooks/use-meetings"
import { Alert, AlertDescription } from "@/components/ui/alert"

interface MeetingViewClientProps {
  meetingId: string
}

export default function MeetingViewClient({ meetingId }: MeetingViewClientProps) {
  const { user, isLoading: userLoading } = useUser()
  const { meeting, loading, error } = useMeeting(meetingId)
  const { deleteMeeting } = useMeetings()
  const router = useRouter()
  const [isDeleting, setIsDeleting] = useState(false)

  const formatDateTime = (dateTime: string | Date) => {
    const date = new Date(dateTime)
    return {
      date: date.toLocaleDateString('en-US', { 
        weekday: 'long',
        month: 'long', 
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

  const getStatusBadge = (meeting: any) => {
    const now = new Date()
    const startTime = new Date(meeting.dateTime)
    const endTime = new Date(startTime.getTime() + (meeting.duration * 60 * 1000))
    
    if (meeting.status === 'cancelled') {
      return <Badge variant="destructive">Cancelled</Badge>
    }
    
    if (now < startTime) {
      return <Badge className="bg-blue-100 text-blue-800 border-blue-200">Upcoming</Badge>
    }
    
    if (now >= startTime && now <= endTime) {
      return <Badge className="bg-green-100 text-green-800 border-green-200">Ongoing</Badge>
    }
    
    return <Badge variant="outline" className="bg-gray-100 text-gray-600">Completed</Badge>
  }

  const getAttendeeStatusBadge = (status: string) => {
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

  const handleDelete = async () => {
    if (!meeting || !window.confirm('Are you sure you want to delete this meeting? This action cannot be undone.')) {
      return
    }

    setIsDeleting(true)
    try {
      await deleteMeeting(meeting._id)
      router.push('/meetings')
    } catch (error) {
      console.error('Error deleting meeting:', error)
      alert('Failed to delete meeting. Please try again.')
    } finally {
      setIsDeleting(false)
    }
  }

  if (userLoading || loading) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
            <div className="space-y-6">
              <div className="h-8 bg-gray-200 rounded animate-pulse"></div>
              <div className="h-64 bg-gray-200 rounded animate-pulse"></div>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (error || !meeting) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
            <Alert className="border-red-200 bg-red-50">
              <AlertDescription className="text-red-800">
                {error || "Meeting not found"}
              </AlertDescription>
            </Alert>
            <div className="mt-4">
              <Link href="/meetings">
                <Button variant="outline">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back to Meetings
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // All authenticated users can view meetings
  if (!user) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
              <p className="text-gray-600">You need to be logged in to view this meeting.</p>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  const { date, time } = formatDateTime(meeting.dateTime)
  const canEdit = user && (user._id === meeting.creator?._id || user?.role === 'hod')
  const canDelete = user && (user._id === meeting.createdBy || user?.role === 'hod' || user?.role === 'faculty')

  const acceptedCount = meeting.attendees?.filter(a => a.status === 'accepted').length || 0
  const declinedCount = meeting.attendees?.filter(a => a.status === 'declined').length || 0
  const pendingCount = meeting.attendees?.filter(a => a.status === 'invited').length || 0

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 space-y-8">
        {/* Breadcrumb */}
        <div>
          <Breadcrumb>
            <BreadcrumbList>
              <BreadcrumbItem>
                <BreadcrumbLink asChild>
                  <Link href="/meetings" className="flex items-center gap-1">
                    <Video className="h-4 w-4" />
                    Meetings
                  </Link>
                </BreadcrumbLink>
              </BreadcrumbItem>
              <BreadcrumbSeparator />
              <BreadcrumbItem>
                <BreadcrumbPage>Meeting Details</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        </div>

        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header */}
          <div className="flex items-start justify-between">
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <h1 className="text-3xl font-bold text-gray-900">{meeting.title}</h1>
                {getStatusBadge(meeting)}
              </div>
              {meeting.description && (
                <p className="text-gray-600 text-lg">{meeting.description}</p>
              )}
            </div>
            
            <div className="flex items-center gap-2">
              <Link href="/meetings">
                <Button variant="outline">
                  <ArrowLeft className="h-4 w-4 mr-2" />
                  Back
                </Button>
              </Link>
              {canEdit && (
                <Link href={`/meetings/${meeting._id}/edit`}>
                  <Button variant="outline">
                    <Edit className="h-4 w-4 mr-2" />
                    Edit
                  </Button>
                </Link>
              )}
              {canDelete && (
                <Button 
                  variant="destructive" 
                  onClick={handleDelete}
                  disabled={isDeleting}
                >
                  {isDeleting ? (
                    <LoadingSpinner size="sm" className="mr-2" />
                  ) : (
                    <Trash2 className="h-4 w-4 mr-2" />
                  )}
                  Delete
                </Button>
              )}
            </div>
          </div>

          {/* Meeting Details Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-blue-600" />
                Meeting Details
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-4">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-5 w-5 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Date</p>
                      <p className="text-gray-900">{date}</p>
                    </div>
                  </div>
                  
                  <div className="flex items-center gap-3">
                    <Clock className="h-5 w-5 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Time & Duration</p>
                      <p className="text-gray-900">{time} ({meeting.duration} minutes)</p>
                    </div>
                  </div>
                </div>

                <div className="space-y-4">
                  {meeting.location && (
                    <div className="flex items-center gap-3">
                      <MapPin className="h-5 w-5 text-gray-500" />
                      <div>
                        <p className="text-sm font-medium text-gray-700">Location</p>
                        <p className="text-gray-900">{meeting.location}</p>
                      </div>
                    </div>
                  )}
                  
                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Type</p>
                      <Badge variant="outline" className="capitalize">{meeting.type}</Badge>
                    </div>
                  </div>
                </div>
              </div>

              {meeting.creator && (
                <div className="pt-4 border-t">
                  <div className="flex items-center gap-3">
                    <User className="h-5 w-5 text-gray-500" />
                    <div>
                      <p className="text-sm font-medium text-gray-700">Organized by</p>
                      <div className="flex items-center gap-2 mt-1">
                        <Avatar className="h-6 w-6">
                          <AvatarFallback className="text-xs bg-blue-100 text-blue-800">
                            {meeting.creator.name?.charAt(0)?.toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <span className="text-gray-900 font-medium">{meeting.creator.name}</span>
                        <span className="text-gray-500">({meeting.creator.email})</span>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Attendees Card */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Users className="h-5 w-5 text-blue-600" />
                Attendees ({meeting.attendees?.length || 0})
              </CardTitle>
              <CardDescription>
                {acceptedCount} accepted • {declinedCount} declined • {pendingCount} pending
              </CardDescription>
            </CardHeader>
            <CardContent>
              {meeting.attendees && meeting.attendees.length > 0 ? (
                <div className="space-y-3">
                  {meeting.attendees.map((attendee: any, index: number) => (
                    <div key={attendee.userId || index} className="flex items-center justify-between p-3 border rounded-lg">
                      <div className="flex items-center gap-3">
                        <Avatar>
                          <AvatarFallback className="bg-gray-100 text-gray-700">
                            {attendee.user?.name?.charAt(0)?.toUpperCase() || 'U'}
                          </AvatarFallback>
                        </Avatar>
                        <div>
                          <p className="font-medium text-gray-900">{attendee.user?.name || 'Unknown User'}</p>
                          <p className="text-sm text-gray-500">{attendee.user?.email}</p>
                          {attendee.user?.role && (
                            <Badge variant="outline" className="text-xs mt-1 capitalize">
                              {attendee.user.role}
                            </Badge>
                          )}
                        </div>
                      </div>
                      <div className="text-right">
                        {getAttendeeStatusBadge(attendee.status)}
                        {attendee.responseDate && attendee.status !== 'invited' && (
                          <p className="text-xs text-gray-500 mt-1">
                            {new Date(attendee.responseDate).toLocaleDateString()}
                          </p>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-gray-500 text-center py-4">No attendees added to this meeting.</p>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </DashboardLayout>
  )
}