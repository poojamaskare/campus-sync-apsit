"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Input } from "@/components/ui/input"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { 
  Video, 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  Plus, 
  Search,
  Filter,
  Home,
  ChevronRight,
  Edit,
  Trash2,
  Eye
} from "lucide-react"
import Link from "next/link"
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
import { useMeetings } from "@/hooks/use-meetings"
import { useUser } from "@/hooks/use-app-data"
import { useOngoingMeetings } from "@/hooks/use-ongoing-meetings"
import MeetingInvitationCard from "@/components/meeting-invitation-card"

export default function MeetingsPageClient() {
  const { user, isLoading: userLoading } = useUser()
  const [statusFilter, setStatusFilter] = useState<'all' | 'upcoming' | 'completed'>('all')
  const [searchTerm, setSearchTerm] = useState('')
  const [activeTab, setActiveTab] = useState<'invitations' | 'ongoing' | 'all'>('invitations')
  
  const { meetings, loading, error, refetch } = useMeetings(statusFilter === 'all' ? undefined : statusFilter, 50)
  const { ongoingMeetings, loading: ongoingLoading, error: ongoingError, refetch: refetchOngoing } = useOngoingMeetings()

  // Filter meetings based on search term
  const filteredMeetings = meetings.filter(meeting =>
    meeting.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
    meeting.description.toLowerCase().includes(searchTerm.toLowerCase()) ||
    meeting.location.toLowerCase().includes(searchTerm.toLowerCase())
  )

  // Separate meetings into invitations (where user is attendee) and created meetings
  const myInvitations = filteredMeetings.filter(meeting => 
    meeting.attendees.some(attendee => 
      attendee.userId === user?._id || attendee.userId.toString() === user?._id?.toString()
    )
  )
  
  const allMeetings = filteredMeetings

  // Group meetings by status
  const now = new Date()
  const upcomingMeetings = filteredMeetings.filter(meeting => {
    const startTime = new Date(meeting.dateTime)
    return startTime > now
  })
  
  const completedMeetings = filteredMeetings.filter(meeting => {
    const startTime = new Date(meeting.dateTime)
    const endTime = new Date(startTime.getTime() + (meeting.duration * 60 * 1000))
    return endTime <= now
  })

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

  const getStatusBadge = (meeting: any) => {
    const now = new Date()
    const startTime = new Date(meeting.dateTime)
    const endTime = new Date(startTime.getTime() + (meeting.duration * 60 * 1000))
    
    if (meeting.status === 'cancelled') {
      return <Badge variant="destructive" className="text-xs">Cancelled</Badge>
    }
    
    if (now < startTime) {
      return <Badge className="text-xs bg-blue-100 text-blue-800 border-blue-200">Upcoming</Badge>
    }
    
    if (now >= startTime && now <= endTime) {
      return <Badge className="text-xs bg-green-100 text-green-800 border-green-200">Ongoing</Badge>
    }
    
    return <Badge variant="outline" className="text-xs bg-gray-100 text-gray-600">Completed</Badge>
  }

  if (userLoading) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <LoadingSpinner size="lg" />
          </div>
        </div>
      </DashboardLayout>
    )
  }

  if (!user || !["hod", "faculty"].includes(user.role)) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-7xl mx-auto">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
              <p className="text-gray-600">You don't have permission to view meetings.</p>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8">
        <div className="max-w-7xl mx-auto">
          {/* Breadcrumb */}
          <div className="mb-6">
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href="/home" className="flex items-center gap-1">
                      <Home className="h-4 w-4" />
                      Dashboard
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Meetings</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          {/* Header */}
          <div className="mb-8">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center space-x-3">
                <Video className="h-8 w-8 text-blue-600" />
                <div>
                  <h1 className="text-3xl font-bold text-gray-900">Meetings</h1>
                  <p className="text-gray-600 mt-1">Manage your scheduled meetings and view meeting history</p>
                </div>
              </div>
              {user && (
                <Link href="/meetings/create">
                  <Button className="flex items-center gap-2">
                    <Plus className="h-4 w-4" />
                    Create Meeting
                  </Button>
                </Link>
              )}
            </div>
            <div className="flex items-center space-x-4 text-sm text-gray-600">
              <span>{upcomingMeetings.length} upcoming</span>
              <span>•</span>
              <span>{completedMeetings.length} completed</span>
            </div>
          </div>

          {/* Filters and Search */}
          <div className="mb-6 flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 h-4 w-4" />
              <Input
                placeholder="Search meetings..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="pl-10"
              />
            </div>
            <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
              <SelectTrigger className="w-full sm:w-48">
                <SelectValue placeholder="Filter by status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="all">All Meetings</SelectItem>
                <SelectItem value="upcoming">Upcoming</SelectItem>
                <SelectItem value="completed">Completed</SelectItem>
              </SelectContent>
            </Select>
          </div>

          {/* Tabs - Show for faculty/hod only */}
          {user && ["faculty", "hod"].includes(user.role) && (
            <div className="mb-6 border-b border-gray-200">
              <nav className="-mb-px flex space-x-8">
                <button
                  onClick={() => setActiveTab('invitations')}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === 'invitations'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  My Invitations ({myInvitations.length})
                </button>
                <button
                  onClick={() => setActiveTab('ongoing')}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === 'ongoing'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  Ongoing Meetings ({ongoingMeetings.length})
                </button>
                <button
                  onClick={() => setActiveTab('all')}
                  className={`py-2 px-1 border-b-2 font-medium text-sm ${
                    activeTab === 'all'
                      ? 'border-blue-500 text-blue-600'
                      : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
                  }`}
                >
                  All Meetings ({allMeetings.length})
                </button>
              </nav>
            </div>
          )}

          {/* Content */}
          {(loading || ongoingLoading) ? (
            <div className="space-y-4">
              {[...Array(5)].map((_, i) => (
                <Card key={i} className="animate-pulse">
                  <CardContent className="p-6">
                    <div className="h-4 bg-gray-200 rounded w-1/4 mb-2"></div>
                    <div className="h-3 bg-gray-200 rounded w-1/2 mb-4"></div>
                    <div className="h-3 bg-gray-200 rounded w-3/4"></div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (error || ongoingError) ? (
            <Card>
              <CardContent className="p-6 text-center">
                <p className="text-red-600">Error loading meetings: {error || ongoingError}</p>
                <Button onClick={() => { refetch(); refetchOngoing(); }} variant="outline" className="mt-4">
                  Try Again
                </Button>
              </CardContent>
            </Card>
          ) : (
            <>
              {/* My Invitations Tab */}
              {user && ["faculty", "hod"].includes(user.role) && activeTab === 'invitations' && (
                <div>
                  {myInvitations.length === 0 ? (
                    <Card>
                      <CardContent className="p-6 text-center">
                        <Video className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                          No meeting invitations
                        </h3>
                        <p className="text-gray-600">
                          You don't have any meeting invitations at the moment.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {myInvitations.map((meeting) => (
                        <MeetingInvitationCard
                          key={meeting._id}
                          meeting={meeting}
                          currentUserId={user._id}
                          onResponseUpdate={refetch}
                        />
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Ongoing Meetings Tab */}
              {user && ["faculty", "hod"].includes(user.role) && activeTab === 'ongoing' && (
                <div>
                  {ongoingMeetings.length === 0 ? (
                    <Card>
                      <CardContent className="p-6 text-center">
                        <Video className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                          No ongoing meetings
                        </h3>
                        <p className="text-gray-600">
                          There are no meetings currently in progress.
                        </p>
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-4">
                      {ongoingMeetings.map((meeting) => (
                        <Card key={meeting._id} className="border-orange-200 bg-orange-50">
                          <CardContent className="p-6">
                            <div className="flex items-start justify-between">
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2 mb-2">
                                  <Badge variant="outline" className="bg-orange-100 text-orange-800 border-orange-300">
                                    <Video className="h-3 w-3 mr-1" />
                                    In Progress
                                  </Badge>
                                  <Badge variant="outline">{meeting.type}</Badge>
                                </div>
                                <h3 className="text-lg font-semibold text-gray-900 mb-2">
                                  {meeting.title}
                                </h3>
                                {meeting.description && (
                                  <p className="text-gray-600 text-sm mb-3 line-clamp-2">
                                    {meeting.description}
                                  </p>
                                )}
                                <div className="flex items-center space-x-4 text-sm text-gray-500">
                                  <div className="flex items-center">
                                    <Calendar className="h-4 w-4 mr-1" />
                                    {new Date(meeting.startTime).toLocaleDateString()}
                                  </div>
                                  <div className="flex items-center">
                                    <Clock className="h-4 w-4 mr-1" />
                                    {new Date(meeting.startTime).toLocaleTimeString([], { 
                                      hour: '2-digit', 
                                      minute: '2-digit' 
                                    })} - {new Date(meeting.endTime).toLocaleTimeString([], { 
                                      hour: '2-digit', 
                                      minute: '2-digit' 
                                    })}
                                  </div>
                                  <div className="flex items-center">
                                    <Users className="h-4 w-4 mr-1" />
                                    {meeting.attendees?.length || 0} attendees
                                  </div>
                                  {meeting.location && (
                                    <div className="flex items-center">
                                      <MapPin className="h-4 w-4 mr-1" />
                                      {meeting.location}
                                    </div>
                                  )}
                                </div>
                                {/* Show attendees with their status */}
                                <div className="mt-3">
                                  <p className="text-xs text-gray-500 mb-2">Participants currently away:</p>
                                  <div className="flex flex-wrap gap-2">
                                    {meeting.attendees?.slice(0, 5).map((attendee, index) => (
                                      <div key={index} className="flex items-center gap-1">
                                        <span className="text-xs bg-white px-2 py-1 rounded border">
                                          {attendee.name}
                                        </span>
                                        <Badge variant="destructive" className="text-xs">
                                          Away
                                        </Badge>
                                      </div>
                                    ))}
                                    {meeting.attendees && meeting.attendees.length > 5 && (
                                      <span className="text-xs text-gray-500">
                                        +{meeting.attendees.length - 5} more
                                      </span>
                                    )}
                                  </div>
                                  {/* Progress indicator */}
                                  <div className="mt-3">
                                    <div className="flex items-center justify-between text-xs text-gray-500 mb-1">
                                      <span>Meeting Progress</span>
                                      <span>{meeting.progress.percentage}% complete</span>
                                    </div>
                                    <div className="w-full bg-gray-200 rounded-full h-2">
                                      <div 
                                        className="bg-orange-600 h-2 rounded-full transition-all duration-300" 
                                        style={{ width: `${meeting.progress.percentage}%` }}
                                      ></div>
                                    </div>
                                    <div className="flex justify-between text-xs text-gray-500 mt-1">
                                      <span>{meeting.progress.elapsed} min elapsed</span>
                                      <span>{meeting.progress.total} min total</span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                              <div className="flex items-center gap-2 ml-4">
                                <Link href={`/meetings/${meeting._id}`}>
                                  <Button size="sm" variant="outline">
                                    <Eye className="h-4 w-4 mr-1" />
                                    View
                                  </Button>
                                </Link>
                                {(user && (user._id === meeting.creator?._id || user?.role === 'hod')) && (
                                  <Link href={`/meetings/${meeting._id}/edit`}>
                                    <Button size="sm" variant="outline">
                                      <Edit className="h-4 w-4 mr-1" />
                                      Edit
                                    </Button>
                                  </Link>
                                )}
                              </div>
                            </div>
                          </CardContent>
                        </Card>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* All Meetings Tab or Default View for HOD */}
              {(!user || !["faculty", "hod"].includes(user.role) || activeTab === 'all') && (
                <>
                  {allMeetings.length === 0 ? (
                    <Card>
                      <CardContent className="p-6 text-center">
                        <Video className="h-12 w-12 text-gray-300 mx-auto mb-4" />
                        <h3 className="text-lg font-medium text-gray-900 mb-2">
                          {searchTerm ? 'No meetings found' : 'No meetings yet'}
                        </h3>
                        <p className="text-gray-600 mb-4">
                          {searchTerm 
                            ? 'Try adjusting your search terms or filters.'
                            : 'Get started by creating your first meeting.'
                          }
                        </p>
                        {!searchTerm && user?.role === "hod" && (
                          <Link href="/meetings/create">
                            <Button>
                              <Plus className="h-4 w-4 mr-2" />
                              Create Meeting
                            </Button>
                          </Link>
                        )}
                      </CardContent>
                    </Card>
                  ) : (
                    <div className="space-y-6">
                      {/* Upcoming Meetings */}
                      {(statusFilter === 'all' || statusFilter === 'upcoming') && upcomingMeetings.length > 0 && (
                        <div>
                          <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                            <Calendar className="h-5 w-5 mr-2" />
                            Upcoming Meetings ({upcomingMeetings.length})
                          </h2>
                          <div className="space-y-4">
                            {upcomingMeetings.map((meeting) => (
                              <Card key={meeting._id} className="hover:shadow-md transition-shadow">
                                <CardContent className="p-6">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-start justify-between mb-3">
                                        <div>
                                          <h3 className="text-lg font-semibold text-gray-900">{meeting.title}</h3>
                                          {meeting.description && (
                                            <p className="text-gray-600 mt-1">{meeting.description}</p>
                                          )}
                                        </div>
                                        {getStatusBadge(meeting)}
                                      </div>
                                      
                                      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-4">
                                        <div className="flex items-center">
                                          <Calendar className="h-4 w-4 mr-1" />
                                          {formatDateTime(meeting.dateTime).date}
                                        </div>
                                        <div className="flex items-center">
                                          <Clock className="h-4 w-4 mr-1" />
                                          {formatDateTime(meeting.dateTime).time} ({meeting.duration} min)
                                        </div>
                                        {meeting.location && (
                                          <div className="flex items-center">
                                            <MapPin className="h-4 w-4 mr-1" />
                                            {meeting.location}
                                          </div>
                                        )}
                                        <div className="flex items-center">
                                          <Users className="h-4 w-4 mr-1" />
                                          {meeting.attendees.length} attendees
                                          {user?.role === 'hod' && (
                                            <>
                                              <span className="mx-1">•</span>
                                              <span className="text-green-600">
                                                {meeting.attendees.filter(a => a.status === 'accepted').length} accepted
                                              </span>
                                              <span className="mx-1">•</span>
                                              <span className="text-red-600">
                                                {meeting.attendees.filter(a => a.status === 'declined').length} declined
                                              </span>
                                            </>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <Link href={`/meetings/${meeting._id}`}>
                                          <Button size="sm" variant="outline">
                                            <Eye className="h-4 w-4 mr-1" />
                                            View
                                          </Button>
                                        </Link>
                                        {(user && (user._id === meeting.creator?._id || user?.role === 'hod')) && (
                                          <>
                                            <Link href={`/meetings/${meeting._id}/edit`}>
                                              <Button size="sm" variant="outline">
                                                <Edit className="h-4 w-4 mr-1" />
                                                Edit
                                              </Button>
                                            </Link>
                                          </>
                                        )}
                                      </div>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}

                      {/* Completed Meetings */}
                      {(statusFilter === 'all' || statusFilter === 'completed') && completedMeetings.length > 0 && (
                        <div>
                          <h2 className="text-xl font-semibold text-gray-900 mb-4 flex items-center">
                            <Clock className="h-5 w-5 mr-2" />
                            Completed Meetings ({completedMeetings.length})
                          </h2>
                          <div className="space-y-4">
                            {completedMeetings.map((meeting) => (
                              <Card key={meeting._id} className="hover:shadow-md transition-shadow bg-gray-50">
                                <CardContent className="p-6">
                                  <div className="flex items-start justify-between">
                                    <div className="flex-1">
                                      <div className="flex items-start justify-between mb-3">
                                        <div>
                                          <h3 className="text-lg font-semibold text-gray-900">{meeting.title}</h3>
                                          {meeting.description && (
                                            <p className="text-gray-600 mt-1">{meeting.description}</p>
                                          )}
                                        </div>
                                        {getStatusBadge(meeting)}
                                      </div>
                                      
                                      <div className="flex flex-wrap items-center gap-4 text-sm text-gray-600 mb-4">
                                        <div className="flex items-center">
                                          <Calendar className="h-4 w-4 mr-1" />
                                          {formatDateTime(meeting.dateTime).date}
                                        </div>
                                        <div className="flex items-center">
                                          <Clock className="h-4 w-4 mr-1" />
                                          {formatDateTime(meeting.dateTime).time}
                                        </div>
                                        {meeting.location && (
                                          <div className="flex items-center">
                                            <MapPin className="h-4 w-4 mr-1" />
                                            {meeting.location}
                                          </div>
                                        )}
                                        <div className="flex items-center">
                                          <Users className="h-4 w-4 mr-1" />
                                          {meeting.attendees.length} attendees
                                          {user?.role === 'hod' && (
                                            <>
                                              <span className="mx-1">•</span>
                                              <span className="text-green-600">
                                                {meeting.attendees.filter(a => a.status === 'accepted').length} accepted
                                              </span>
                                              <span className="mx-1">•</span>
                                              <span className="text-red-600">
                                                {meeting.attendees.filter(a => a.status === 'declined').length} declined
                                              </span>
                                            </>
                                          )}
                                        </div>
                                      </div>

                                      <div className="flex items-center gap-2">
                                        <Link href={`/meetings/${meeting._id}`}>
                                          <Button size="sm" variant="outline">
                                            <Eye className="h-4 w-4 mr-1" />
                                            View
                                          </Button>
                                        </Link>
                                      </div>
                                    </div>
                                  </div>
                                </CardContent>
                              </Card>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      </div>
    </DashboardLayout>
  )
}