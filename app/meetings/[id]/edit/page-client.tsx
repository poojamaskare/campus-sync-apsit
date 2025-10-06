"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Badge } from "@/components/ui/badge"
import { 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  Home,
  ChevronLeft,
  Plus,
  X,
  Save,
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
import { useMeeting, useMeetings } from "@/hooks/use-meetings"
import { useUser, useGroups } from "@/hooks/use-app-data"
import { toast } from "sonner"

interface MeetingEditClientProps {
  meetingId: string
}

interface Attendee {
  userId: string
  name: string
  email: string
  role: string
  status?: string
}

interface Group {
  _id: string
  name: string
  members?: any[]
}

interface GroupMember {
  _id: string
  name: string
  email: string
  role: string
}

export default function MeetingEditClient({ meetingId }: MeetingEditClientProps) {
  const { user, isLoading: userLoading } = useUser()
  const { groups, isLoading: groupsLoading } = useGroups()
  const { meeting, loading: meetingLoading, error } = useMeeting(meetingId)
  const { updateMeeting, deleteMeeting } = useMeetings()
  const router = useRouter()
  
  const [formData, setFormData] = useState({
    title: '',
    description: '',
    dateTime: '',
    duration: 60,
    location: '',
    type: 'general'
  })
  
  const [attendees, setAttendees] = useState<Attendee[]>([])
  const [newAttendeeEmail, setNewAttendeeEmail] = useState('')
  const [selectedGroupId, setSelectedGroupId] = useState('')
  const [groupMembers, setGroupMembers] = useState<GroupMember[]>([])
  const [loadingGroupMembers, setLoadingGroupMembers] = useState(false)
  const [isLoading, setIsLoading] = useState(false)
  const [isDeleting, setIsDeleting] = useState(false)
  const [errors, setErrors] = useState<{[key: string]: string}>({})

  // Load meeting data when component mounts
  useEffect(() => {
    if (meeting) {
      setFormData({
        title: meeting.title || '',
        description: meeting.description || '',
        dateTime: meeting.dateTime ? new Date(meeting.dateTime).toISOString().slice(0, 16) : '',
        duration: meeting.duration || 60,
        location: meeting.location || '',
        type: meeting.type || 'general'
      })
      
      // Convert meeting attendees to our format
      if (meeting.attendees) {
        const convertedAttendees = meeting.attendees.map(attendee => ({
          userId: attendee.userId,
          name: attendee.user?.name || '',
          email: attendee.user?.email || '',
          role: attendee.user?.role || '',
          status: attendee.status
        }))
        setAttendees(convertedAttendees)
      }
    }
  }, [meeting])

  const handleInputChange = (field: string, value: string | number) => {
    setFormData(prev => ({ ...prev, [field]: value }))
    // Clear error when user starts typing
    if (errors[field]) {
      setErrors(prev => ({ ...prev, [field]: '' }))
    }
  }

  const validateForm = () => {
    const newErrors: {[key: string]: string} = {}

    if (!formData.title.trim()) {
      newErrors.title = 'Meeting title is required'
    }

    if (!formData.dateTime) {
      newErrors.dateTime = 'Date and time are required'
    } else {
      const meetingDate = new Date(formData.dateTime)
      const now = new Date()
      if (meetingDate <= now) {
        newErrors.dateTime = 'Meeting must be scheduled for a future date and time'
      }
    }

    if (formData.duration < 15) {
      newErrors.duration = 'Meeting duration must be at least 15 minutes'
    }

    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const addAttendee = () => {
    const email = newAttendeeEmail.trim()
    if (!email) return

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      toast.error('Please enter a valid email address')
      return
    }

    if (attendees.find(a => a.email === email)) {
      toast.error('This email is already invited')
      return
    }

    const newAttendee: Attendee = {
      userId: '', // Will be resolved on server
      name: email.split('@')[0], // Temporary name
      email,
      role: 'external'
    }

    setAttendees(prev => [...prev, newAttendee])
    setNewAttendeeEmail('')
    toast.success('Attendee added successfully')
  }

  const removeAttendee = (email: string) => {
    setAttendees(prev => prev.filter(a => a.email !== email))
  }

  const handleGroupSelection = async (groupId: string) => {
    setSelectedGroupId(groupId)
    if (!groupId) {
      setGroupMembers([])
      return
    }

    setLoadingGroupMembers(true)
    try {
      const response = await fetch(`/api/groups/${groupId}/members`)
      if (!response.ok) {
        throw new Error('Failed to fetch group members')
      }
      const data = await response.json()
      setGroupMembers(data.members || [])
    } catch (error) {
      toast.error('Failed to load group members')
      console.error('Error fetching group members:', error)
      setGroupMembers([])
    } finally {
      setLoadingGroupMembers(false)
    }
  }

  const addGroupMemberFromDropdown = (memberId: string) => {
    if (!memberId) return
    
    const selectedMember = groupMembers.find(m => m._id === memberId)
    if (!selectedMember) return

    const newAttendee: Attendee = {
      userId: selectedMember._id,
      name: selectedMember.name,
      email: selectedMember.email,
      role: selectedMember.role
    }

    if (!attendees.find(a => a.userId === selectedMember._id)) {
      setAttendees(prev => [...prev, newAttendee])
      toast.success(`${selectedMember.name} added to attendees`)
    } else {
      toast.error('This person is already invited')
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!validateForm()) {
      toast.error('Please fix the form errors before submitting')
      return
    }
    
    setIsLoading(true)
    
    try {
      const updateData = {
        title: formData.title,
        description: formData.description,
        dateTime: formData.dateTime,
        duration: formData.duration,
        location: formData.location,
        type: formData.type,
        // Only include attendees that need to be updated (new ones)
        attendees: attendees.map(a => ({
          userId: a.userId || a.email,
          status: (a.status as "invited" | "accepted" | "declined") || "invited",
          responseDate: null,
          user: {
            _id: a.userId || '',
            name: a.name,
            email: a.email,
            role: a.role
          }
        }))
      }
      
      await updateMeeting(meetingId, updateData)
      
      toast.success('Meeting updated successfully!')
      router.push(`/meetings/${meetingId}`)
    } catch (error) {
      toast.error('Failed to update meeting')
      console.error('Error updating meeting:', error)
    } finally {
      setIsLoading(false)
    }
  }

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this meeting? This action cannot be undone.')) {
      return
    }

    setIsDeleting(true)
    
    try {
      await deleteMeeting(meetingId)
      toast.success('Meeting deleted successfully!')
      router.push('/meetings')
    } catch (error) {
      toast.error('Failed to delete meeting')
      console.error('Error deleting meeting:', error)
    } finally {
      setIsDeleting(false)
    }
  }

  // Generate time options for today and future dates
  const getMinDateTime = () => {
    const now = new Date()
    const year = now.getFullYear()
    const month = String(now.getMonth() + 1).padStart(2, '0')
    const day = String(now.getDate()).padStart(2, '0')
    const hours = String(now.getHours()).padStart(2, '0')
    const minutes = String(Math.ceil(now.getMinutes() / 15) * 15).padStart(2, '0')
    return `${year}-${month}-${day}T${hours}:${minutes}`
  }

  if (userLoading || meetingLoading) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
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
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
              <p className="text-gray-600">You don't have permission to edit meetings.</p>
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
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Meeting Not Found</h1>
              <p className="text-gray-600">The meeting you're trying to edit doesn't exist or has been removed.</p>
              <Link href="/meetings">
                <Button className="mt-4">
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Back to Meetings
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  // Check if user can edit this meeting
  const canEdit = user._id === meeting.creator?._id || user.role === 'hod' || user.role === 'faculty'
  
  if (!canEdit) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
              <p className="text-gray-600">You don't have permission to edit this meeting.</p>
              <Link href={`/meetings/${meetingId}`}>
                <Button className="mt-4">
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  View Meeting
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </DashboardLayout>
    )
  }

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8">
        <div className="max-w-4xl mx-auto">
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
                  <BreadcrumbLink asChild>
                    <Link href="/meetings">Meetings</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href={`/meetings/${meetingId}`}>{meeting.title}</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Edit</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
          </div>

          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <div>
              <h1 className="text-3xl font-bold text-gray-900">Edit Meeting</h1>
              <p className="text-gray-600 mt-1">Update meeting details and manage attendees</p>
            </div>
            <div className="flex items-center gap-2">
              <Button 
                variant="destructive" 
                onClick={handleDelete}
                disabled={isDeleting}
              >
                <Trash2 className="h-4 w-4 mr-2" />
                {isDeleting ? 'Deleting...' : 'Delete Meeting'}
              </Button>
              <Link href={`/meetings/${meetingId}`}>
                <Button variant="outline">
                  <ChevronLeft className="h-4 w-4 mr-2" />
                  Cancel
                </Button>
              </Link>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Calendar className="h-5 w-5" />
                  Meeting Details
                </CardTitle>
                <CardDescription>
                  Update the basic information about your meeting
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="title">Meeting Title *</Label>
                    <Input
                      id="title"
                      type="text"
                      value={formData.title}
                      onChange={(e) => handleInputChange('title', e.target.value)}
                      placeholder="Enter meeting title"
                      className={errors.title ? 'border-red-500' : ''}
                    />
                    {errors.title && <p className="text-sm text-red-500">{errors.title}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="type">Meeting Type</Label>
                    <Select value={formData.type} onValueChange={(value) => handleInputChange('type', value)}>
                      <SelectTrigger>
                        <SelectValue placeholder="Select meeting type" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="department">Department</SelectItem>
                        <SelectItem value="project">Project</SelectItem>
                        <SelectItem value="review">Review</SelectItem>
                        <SelectItem value="planning">Planning</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="description">Description</Label>
                  <Textarea
                    id="description"
                    value={formData.description}
                    onChange={(e) => handleInputChange('description', e.target.value)}
                    placeholder="Enter meeting description"
                    rows={3}
                  />
                </div>

                <div className="grid md:grid-cols-3 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="dateTime">Date & Time *</Label>
                    <Input
                      id="dateTime"
                      type="datetime-local"
                      value={formData.dateTime}
                      onChange={(e) => handleInputChange('dateTime', e.target.value)}
                      min={getMinDateTime()}
                      className={errors.dateTime ? 'border-red-500' : ''}
                    />
                    {errors.dateTime && <p className="text-sm text-red-500">{errors.dateTime}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="duration">Duration (minutes)</Label>
                    <Input
                      id="duration"
                      type="number"
                      value={formData.duration}
                      onChange={(e) => handleInputChange('duration', parseInt(e.target.value))}
                      min="15"
                      step="15"
                      className={errors.duration ? 'border-red-500' : ''}
                    />
                    {errors.duration && <p className="text-sm text-red-500">{errors.duration}</p>}
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      type="text"
                      value={formData.location}
                      onChange={(e) => handleInputChange('location', e.target.value)}
                      placeholder="Enter meeting location"
                    />
                  </div>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <Users className="h-5 w-5" />
                  Attendees ({attendees.length})
                </CardTitle>
                <CardDescription>
                  Manage meeting attendees and invitations
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add attendee by email */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">Add Attendee by Email</Label>
                  <div className="flex gap-2">
                    <Input
                      type="email"
                      value={newAttendeeEmail}
                      onChange={(e) => setNewAttendeeEmail(e.target.value)}
                      placeholder="Enter email address"
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addAttendee())}
                    />
                    <Button type="button" onClick={addAttendee} variant="outline">
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>

                {/* Add Members by Group */}
                <div className="space-y-3">
                  <Label className="text-sm font-medium">Add Members by Group</Label>
                  
                  {/* Group Selection Dropdown */}
                  <div>
                    <Label className="text-xs text-gray-600 mb-1 block">Select Group</Label>
                    <Select value={selectedGroupId} onValueChange={handleGroupSelection}>
                      <SelectTrigger>
                        <SelectValue placeholder={
                          groupsLoading 
                            ? "Loading groups..." 
                            : groups.length === 0 
                              ? "No groups found" 
                              : "Select a group"
                        } />
                      </SelectTrigger>
                      <SelectContent>
                        {groups.map((group: Group) => (
                          <SelectItem key={group._id} value={group._id}>
                            <div className="flex items-center justify-between w-full">
                              <span className="font-medium">{group.name}</span>
                              <span className="text-xs text-gray-400">
                                {group.members?.length || 0} members
                              </span>
                            </div>
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>

                  {/* Group Members Dropdown */}
                  {selectedGroupId && groupMembers.length > 0 && (
                    <div>
                      <Label className="text-xs text-gray-600 mb-1 block">Add Group Member</Label>
                      <Select onValueChange={addGroupMemberFromDropdown}>
                        <SelectTrigger>
                          <SelectValue placeholder="Select member to invite" />
                        </SelectTrigger>
                        <SelectContent>
                          {groupMembers
                            .filter(member => !attendees.find(a => a.userId === member._id))
                            .map((member) => (
                              <SelectItem key={member._id} value={member._id}>
                                <div className="flex items-center justify-between w-full">
                                  <div>
                                    <span className="font-medium">{member.name}</span>
                                    <span className="text-xs text-gray-500 ml-2">({member.role})</span>
                                  </div>
                                  <span className="text-xs text-gray-400">{member.email}</span>
                                </div>
                              </SelectItem>
                            ))}
                        </SelectContent>
                      </Select>
                      {groupMembers.filter(member => !attendees.find(a => a.userId === member._id)).length === 0 && (
                        <p className="text-xs text-gray-500 mt-1">All group members already invited</p>
                      )}
                    </div>
                  )}

                  {selectedGroupId && groupMembers.length === 0 && !loadingGroupMembers && (
                    <p className="text-xs text-gray-500">Selected group has no members</p>
                  )}

                  {loadingGroupMembers && (
                    <p className="text-xs text-gray-500">Loading group members...</p>
                  )}
                </div>
                
                {attendees.length > 0 && (
                  <div className="space-y-2">
                    <Label>Invited Attendees ({attendees.length})</Label>
                    <div className="space-y-2">
                      {attendees.map((attendee) => (
                        <div key={attendee.email} className="flex items-center justify-between p-3 bg-gray-50 rounded-lg">
                          <div className="flex items-center space-x-3">
                            <div>
                              <p className="font-medium">{attendee.name}</p>
                              <p className="text-sm text-gray-600">{attendee.email}</p>
                            </div>
                            <div className="flex items-center gap-2">
                              <Badge variant="outline" className="text-xs">
                                {attendee.role}
                              </Badge>
                              {attendee.status && (
                                <Badge variant={attendee.status === 'accepted' ? 'default' : attendee.status === 'declined' ? 'destructive' : 'secondary'} className="text-xs">
                                  {attendee.status}
                                </Badge>
                              )}
                            </div>
                          </div>
                          <Button
                            type="button"
                            variant="ghost"
                            size="sm"
                            onClick={() => removeAttendee(attendee.email)}
                          >
                            <X className="h-4 w-4" />
                          </Button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </CardContent>
            </Card>

            <div className="flex justify-end gap-4">
              <Link href={`/meetings/${meetingId}`}>
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={isLoading}>
                <Save className="h-4 w-4 mr-2" />
                {isLoading ? 'Updating...' : 'Update Meeting'}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  )
}