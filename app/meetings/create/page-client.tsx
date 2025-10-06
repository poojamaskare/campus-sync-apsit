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
  Video, 
  Calendar, 
  Clock, 
  MapPin, 
  Users, 
  Home,
  ChevronLeft,
  Plus,
  X,
  Save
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
import { useMeetings } from "@/hooks/use-meetings"
import { useUser, useGroups } from "@/hooks/use-app-data"
import { toast } from "sonner"

interface Attendee {
  userId: string
  name: string
  email: string
  role: string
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

export default function CreateMeetingPageClient() {
  const { user, isLoading: userLoading } = useUser()
  const { groups, isLoading: groupsLoading } = useGroups()
  const { createMeeting } = useMeetings()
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
  const [errors, setErrors] = useState<{[key: string]: string}>({})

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
      if (meetingDate <= new Date()) {
        newErrors.dateTime = 'Meeting must be scheduled for a future date and time'
      }
    }
    
    if (formData.duration < 15) {
      newErrors.duration = 'Duration must be at least 15 minutes'
    }
    
    setErrors(newErrors)
    return Object.keys(newErrors).length === 0
  }

  const addAttendeeByEmail = async () => {
    if (!newAttendeeEmail.trim()) return
    
    try {
      // First, try to find the user in the database
      const searchResponse = await fetch(`/api/users/search?email=${encodeURIComponent(newAttendeeEmail)}`)
      if (searchResponse.ok) {
        const searchData = await searchResponse.json()
        
        if (searchData.user) {
          // User found in database - use their actual information
          const foundUser: Attendee = {
            userId: searchData.user.userId,
            name: searchData.user.name,
            email: searchData.user.email,
            role: searchData.user.role
          }
          
          if (!attendees.find(a => a.email === newAttendeeEmail)) {
            setAttendees(prev => [...prev, foundUser])
            setNewAttendeeEmail('')
            toast.success(`Added ${foundUser.name} (${foundUser.role})`)
          } else {
            toast.error('This user is already invited')
          }
          return
        }
      }

      // User not found in database - create guest attendee
      const newAttendee: Attendee = {
        userId: `temp_${Date.now()}`,
        name: newAttendeeEmail.split('@')[0],
        email: newAttendeeEmail,
        role: 'guest' // Mark as guest since not in our system
      }
      
      if (!attendees.find(a => a.email === newAttendeeEmail)) {
        setAttendees(prev => [...prev, newAttendee])
        setNewAttendeeEmail('')
        toast.success(`Added external attendee: ${newAttendee.name}`)
      } else {
        toast.error('This attendee is already added')
      }
    } catch (error) {
      console.error('Error adding attendee:', error)
      toast.error('Failed to add attendee')
    }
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
      await createMeeting({
        ...formData,
        attendees: attendees.map(a => ({ userId: a.userId }))
      })
      
      toast.success('Meeting created successfully!')
      router.push('/meetings')
    } catch (error) {
      toast.error('Failed to create meeting')
      console.error('Error creating meeting:', error)
    } finally {
      setIsLoading(false)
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

  if (userLoading) {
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

  if (!user) {
    return (
      <DashboardLayout>
        <div className="p-6 lg:p-8">
          <div className="max-w-4xl mx-auto">
            <div className="text-center py-12">
              <h1 className="text-2xl font-bold text-gray-900 mb-4">Access Denied</h1>
              <p className="text-gray-600">You need to be logged in to create a meeting.</p>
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
                  <BreadcrumbPage>Create Meeting</BreadcrumbPage>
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
                  <h1 className="text-3xl font-bold text-gray-900">Create Meeting</h1>
                  <p className="text-gray-600 mt-1">Schedule a new meeting with your team</p>
                </div>
              </div>
              <Link href="/meetings">
                <Button variant="outline">
                  <ChevronLeft className="h-4 w-4 mr-1" />
                  Back to Meetings
                </Button>
              </Link>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6">
            {/* Meeting Details */}
            <Card>
              <CardHeader>
                <CardTitle>Meeting Details</CardTitle>
                <CardDescription>Basic information about the meeting</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="md:col-span-2">
                    <Label htmlFor="title">Meeting Title *</Label>
                    <Input
                      id="title"
                      value={formData.title}
                      onChange={(e) => handleInputChange('title', e.target.value)}
                      placeholder="Enter meeting title"
                      className={errors.title ? 'border-red-500' : ''}
                    />
                    {errors.title && <p className="text-sm text-red-600 mt-1">{errors.title}</p>}
                  </div>
                  
                  <div className="md:col-span-2">
                    <Label htmlFor="description">Description</Label>
                    <Textarea
                      id="description"
                      value={formData.description}
                      onChange={(e) => handleInputChange('description', e.target.value)}
                      placeholder="Enter meeting description (optional)"
                      rows={3}
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="dateTime">Date & Time *</Label>
                    <Input
                      id="dateTime"
                      type="datetime-local"
                      value={formData.dateTime}
                      onChange={(e) => handleInputChange('dateTime', e.target.value)}
                      min={getMinDateTime()}
                      className={errors.dateTime ? 'border-red-500' : ''}
                    />
                    {errors.dateTime && <p className="text-sm text-red-600 mt-1">{errors.dateTime}</p>}
                  </div>
                  
                  <div>
                    <Label htmlFor="duration">Duration (minutes) *</Label>
                    <Select value={formData.duration.toString()} onValueChange={(value) => handleInputChange('duration', parseInt(value))}>
                      <SelectTrigger className={errors.duration ? 'border-red-500' : ''}>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="15">15 minutes</SelectItem>
                        <SelectItem value="30">30 minutes</SelectItem>
                        <SelectItem value="45">45 minutes</SelectItem>
                        <SelectItem value="60">1 hour</SelectItem>
                        <SelectItem value="90">1.5 hours</SelectItem>
                        <SelectItem value="120">2 hours</SelectItem>
                        <SelectItem value="180">3 hours</SelectItem>
                      </SelectContent>
                    </Select>
                    {errors.duration && <p className="text-sm text-red-600 mt-1">{errors.duration}</p>}
                  </div>
                  
                  <div>
                    <Label htmlFor="location">Location</Label>
                    <Input
                      id="location"
                      value={formData.location}
                      onChange={(e) => handleInputChange('location', e.target.value)}
                      placeholder="Enter meeting location (optional)"
                    />
                  </div>
                  
                  <div>
                    <Label htmlFor="type">Meeting Type</Label>
                    <Select value={formData.type} onValueChange={(value) => handleInputChange('type', value)}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="general">General</SelectItem>
                        <SelectItem value="department">Department</SelectItem>
                        <SelectItem value="project">Project</SelectItem>
                        <SelectItem value="one-on-one">One-on-One</SelectItem>
                        <SelectItem value="training">Training</SelectItem>
                        <SelectItem value="review">Review</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Attendees */}
            <Card>
              <CardHeader>
                <CardTitle>Attendees</CardTitle>
                <CardDescription>Add people to invite to this meeting</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                {/* Add by Email */}
                <div>
                  <Label className="text-sm font-medium mb-2 block">Add by Email</Label>
                  <div className="flex gap-2">
                    <Input
                      value={newAttendeeEmail}
                      onChange={(e) => setNewAttendeeEmail(e.target.value)}
                      placeholder="Enter email address"
                      onKeyPress={(e) => e.key === 'Enter' && (e.preventDefault(), addAttendeeByEmail())}
                    />
                    <Button type="button" onClick={addAttendeeByEmail} variant="outline">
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
                            <Badge variant="outline" className="text-xs">
                              {attendee.role}
                            </Badge>
                          </div>
                          <Button
                            type="button"
                            onClick={() => removeAttendee(attendee.email)}
                            variant="ghost"
                            size="sm"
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

            {/* Actions */}
            <div className="flex items-center justify-end space-x-4">
              <Link href="/meetings">
                <Button type="button" variant="outline">
                  Cancel
                </Button>
              </Link>
              <Button type="submit" disabled={isLoading}>
                {isLoading ? (
                  <>
                    <LoadingSpinner size="sm" className="mr-2" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Save className="h-4 w-4 mr-2" />
                    Create Meeting
                  </>
                )}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </DashboardLayout>
  )
}