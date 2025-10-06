"use client"

import React, { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Switch } from "@/components/ui/switch"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { Avatar, AvatarFallback } from "@/components/ui/avatar"
import { Badge } from "@/components/ui/badge"
import { User, Mail, Shield, Building2, Save, Edit, X, Check, Home, Phone, Bell, Clock, Send, Circle } from "lucide-react"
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
import { useAutomaticStatus } from "@/hooks/use-automatic-status"
import { useQueryClient } from "@tanstack/react-query"
import Link from "next/link"

export default function ProfilePageClient() {
  const { user, isLoading } = useUser()
  const { automaticStatus, loading: statusLoading, recalculate } = useAutomaticStatus()
  const [isEditing, setIsEditing] = useState(false)
  const [editedName, setEditedName] = useState("")
  
  // Notification preferences state
  const [isEditingNotifications, setIsEditingNotifications] = useState(false)
  const [notificationPrefs, setNotificationPrefs] = useState({
    whatsappNumber: "",
    notificationTime: "",
    enabled: false
  })
  
  // Status state - only allow manual offline, others are automatic
  const [isEditingStatus, setIsEditingStatus] = useState(false)
  const [isManualOffline, setIsManualOffline] = useState(false)
  const [currentStatus, setCurrentStatus] = useState<'online' | 'offline' | 'busy'>('online')
  
  const [isSaving, setIsSaving] = useState(false)
  const [isSavingNotifications, setIsSavingNotifications] = useState(false)
  const [isSavingStatus, setIsSavingStatus] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")
  const [notificationError, setNotificationError] = useState("")
  const [notificationSuccess, setNotificationSuccess] = useState("")
  const [statusError, setStatusError] = useState("")
  const [statusSuccess, setStatusSuccess] = useState("")
  const queryClient = useQueryClient()

  // Set edited values when user data loads
  useEffect(() => {
    if (user && !editedName) {
      setEditedName(user.name || "")
      
      // Load notification preferences
      setNotificationPrefs({
        whatsappNumber: user.notificationPreferences?.whatsappNumber || "",
        notificationTime: user.notificationPreferences?.notificationTime || "",
        enabled: user.notificationPreferences?.enabled !== false // Default to true unless explicitly disabled
      })
      
      // Load user status
      setIsManualOffline(user.status === 'offline')
      setCurrentStatus(user.status || 'online')
    }
  }, [user, editedName])

  // Update current status based on automatic status and manual offline setting
  useEffect(() => {
    if (!statusLoading) {
      if (isManualOffline) {
        setCurrentStatus('offline')
      } else {
        setCurrentStatus(automaticStatus)
      }
    }
  }, [automaticStatus, isManualOffline, statusLoading])

  const handleEdit = () => {
    setIsEditing(true)
    setError("")
    setSuccess("")
  }

  const handleCancel = () => {
    setIsEditing(false)
    setEditedName(user?.name || "")
    setError("")
  }

  const handleSave = async () => {
    if (!editedName.trim()) {
      setError("Name cannot be empty")
      return
    }

    setIsSaving(true)
    setError("")

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: editedName.trim(),
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess("Profile updated successfully!")
        setIsEditing(false)
        
        // Invalidate and refetch user data
        queryClient.invalidateQueries({ queryKey: ['user'] })
        
        // Clear success message after 3 seconds
        setTimeout(() => setSuccess(""), 3000)
      } else {
        setError(data.error || "Failed to update profile")
      }
    } catch (error) {
      setError("An error occurred while updating profile")
      console.error("Profile update error:", error)
    } finally {
      setIsSaving(false)
    }
  }

  const handleEditNotifications = () => {
    setIsEditingNotifications(true)
    setNotificationError("")
    setNotificationSuccess("")
  }

  const handleCancelNotifications = () => {
    setIsEditingNotifications(false)
    // Reset to original values
    setNotificationPrefs({
      whatsappNumber: user?.notificationPreferences?.whatsappNumber || "",
      notificationTime: user?.notificationPreferences?.notificationTime || "",
      enabled: user?.notificationPreferences?.enabled !== false
    })
    setNotificationError("")
  }

  const handleSaveNotifications = async () => {
    if (notificationPrefs.enabled && !notificationPrefs.whatsappNumber.trim()) {
      setNotificationError("WhatsApp number is required when notifications are enabled")
      return
    }

    if (notificationPrefs.enabled && !notificationPrefs.notificationTime) {
      setNotificationError("Please select a notification time")
      return
    }

    setIsSavingNotifications(true)
    setNotificationError("")

    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: user?.name, // Keep existing name
          whatsappNumber: user?.whatsappNumber, // Keep existing WhatsApp
          notificationPreferences: notificationPrefs,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setNotificationSuccess("Notification preferences updated successfully!")
        setIsEditingNotifications(false)
        
        // Invalidate and refetch user data
        queryClient.invalidateQueries({ queryKey: ['user'] })
        
        // Clear success message after 3 seconds
        setTimeout(() => setNotificationSuccess(""), 3000)
      } else {
        setNotificationError(data.error || "Failed to update notification preferences")
      }
    } catch (error) {
      setNotificationError("An error occurred while updating notification preferences")
      console.error("Notification preferences update error:", error)
    } finally {
      setIsSavingNotifications(false)
    }
  }

  const handleSendTestNotification = async () => {
    setIsSendingTest(true)
    setNotificationError("")
    setNotificationSuccess("")

    try {
      const response = await fetch('/api/notifications/daily', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (response.ok) {
        setNotificationSuccess("Test notification sent successfully! Check your WhatsApp.")
        // Clear success message after 5 seconds
        setTimeout(() => setNotificationSuccess(""), 5000)
      } else {
        setNotificationError(data.error || "Failed to send test notification")
      }
    } catch (error) {
      setNotificationError("An error occurred while sending test notification")
      console.error("Test notification error:", error)
    } finally {
      setIsSendingTest(false)
    }
  }

  const handleStatusUpdate = async (newStatus: 'offline' | 'auto') => {
    setIsSavingStatus(true)
    setStatusError("")

    try {
      const isGoingOffline = newStatus === 'offline'
      
      const response = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: user?.name,
          status: isGoingOffline ? 'offline' : automaticStatus,
          isManualOffline: isGoingOffline,
        }),
      })

      const data = await response.json()

      if (response.ok) {
        setIsManualOffline(isGoingOffline)
        if (isGoingOffline) {
          setCurrentStatus('offline')
        } else {
          setCurrentStatus(automaticStatus)
          // Recalculate automatic status
          recalculate()
        }
        
        setStatusSuccess(
          isGoingOffline 
            ? "Status set to offline manually!" 
            : "Status returned to automatic mode!"
        )
        setIsEditingStatus(false)
        
        // Invalidate and refetch user data
        queryClient.invalidateQueries({ queryKey: ['user'] })
        
        // Clear success message after 3 seconds
        setTimeout(() => setStatusSuccess(""), 3000)
      } else {
        setStatusError(data.error || "Failed to update status")
      }
    } catch (error) {
      setStatusError("An error occurred while updating status")
      console.error("Status update error:", error)
    } finally {
      setIsSavingStatus(false)
    }
  }

  // Generate time options for the dropdown
  const generateTimeOptions = () => {
    const times = []
    for (let hour = 0; hour < 24; hour++) {
      for (let minute = 0; minute < 60; minute += 30) {
        const timeString = `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')}`
        const displayTime = new Date(`1970-01-01T${timeString}:00`).toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
          hour12: true
        })
        times.push({ value: timeString, label: displayTime })
      }
    }
    return times
  }

  if (isLoading || !user) {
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

  const getRoleBadgeColor = (role: string) => {
    switch (role) {
      case "hod":
        return "bg-purple-100 text-purple-800 border-purple-200"
      case "faculty":
        return "bg-blue-100 text-blue-800 border-blue-200"
      case "student":
        return "bg-green-100 text-green-800 border-green-200"
      default:
        return "bg-gray-100 text-gray-800 border-gray-200"
    }
  }

  const getRoleIcon = (role: string) => {
    switch (role) {
      case "hod":
        return <Shield className="h-4 w-4" />
      case "faculty":
        return <User className="h-4 w-4" />
      case "student":
        return <User className="h-4 w-4" />
      default:
        return <User className="h-4 w-4" />
    }
  }

  const getStatusInfo = (status: string, isAuto = false) => {
    switch (status) {
      case "online":
        return {
          color: "bg-green-100 text-green-800 border-green-200",
          icon: <Circle className="h-3 w-3 fill-green-500 text-green-500" />,
          label: isAuto ? "Online (Auto)" : "Online"
        }
      case "busy":
        return {
          color: "bg-yellow-100 text-yellow-800 border-yellow-200",
          icon: <Circle className="h-3 w-3 fill-yellow-500 text-yellow-500" />,
          label: isAuto ? "Busy (Auto)" : "Busy"
        }
      case "offline":
        return {
          color: "bg-gray-100 text-gray-800 border-gray-200",
          icon: <Circle className="h-3 w-3 fill-gray-500 text-gray-500" />,
          label: "Offline (Manual)"
        }
      default:
        return {
          color: "bg-green-100 text-green-800 border-green-200",
          icon: <Circle className="h-3 w-3 fill-green-500 text-green-500" />,
          label: "Online"
        }
    }
  }

  return (
    <DashboardLayout>
      <div className="p-6 lg:p-8 space-y-8 animate-in fade-in-0 duration-300">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href="/home" className="flex items-center hover:text-blue-600 transition-colors">
                      <Home className="h-4 w-4 mr-1" />
                      Home
                    </Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>Profile</BreadcrumbPage>
                </BreadcrumbItem>
              </BreadcrumbList>
            </Breadcrumb>
            <h1 className="text-3xl font-bold text-gray-900 mt-2">My Profile</h1>
            <p className="text-gray-600 mt-1">Manage your account information</p>
          </div>
        </div>

        {/* Success/Error Messages */}
        {success && (
          <Alert className="border-green-200 bg-green-50">
            <Check className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">{success}</AlertDescription>
          </Alert>
        )}

        {error && (
          <Alert className="border-red-200 bg-red-50">
            <X className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">{error}</AlertDescription>
          </Alert>
        )}

        <div className="max-w-4xl mx-auto">
          <div className="grid gap-6">
            {/* Profile Information Card */}
            <Card className="shadow-lg hover:shadow-xl transition-all duration-300">
              <CardHeader className="pb-4">
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-semibold text-gray-900">Profile Information</CardTitle>
                    <CardDescription>Your personal account details</CardDescription>
                  </div>
                  {!isEditing && (
                    <Button 
                      onClick={handleEdit}
                      variant="outline" 
                      size="sm"
                      className="hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
                    >
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Profile Avatar and Name */}
                <div className="flex items-start space-x-6">
                  <div className="flex-shrink-0">
                    <Avatar className="h-20 w-20 ring-4 ring-gray-100">
                      <AvatarFallback className="text-2xl font-bold bg-gradient-to-br from-blue-500 to-indigo-600 text-white">
                        {(user.name?.charAt(0) || "U").toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </div>
                  
                  <div className="flex-1 space-y-4">
                    {/* Name Field */}
                    <div className="space-y-2">
                      <Label htmlFor="name" className="text-sm font-medium text-gray-700 flex items-center">
                        <User className="h-4 w-4 mr-2 text-gray-500" />
                        Full Name
                      </Label>
                      {isEditing ? (
                        <Input
                          id="name"
                          value={editedName}
                          onChange={(e) => setEditedName(e.target.value)}
                          placeholder="Enter your full name"
                          className="max-w-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                          disabled={isSaving}
                        />
                      ) : (
                        <p className="text-lg font-semibold text-gray-900">{user.name}</p>
                      )}
                    </div>

                    {/* Email Field */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <Mail className="h-4 w-4 mr-2 text-gray-500" />
                        Email Address
                      </Label>
                      <div className="flex items-center space-x-2">
                        <p className="text-gray-900">{user.email}</p>
                        <Badge variant="outline" className="text-xs bg-gray-50">
                          Non-editable
                        </Badge>
                      </div>
                    </div>

                    {/* Role Field */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <Shield className="h-4 w-4 mr-2 text-gray-500" />
                        Role
                      </Label>
                      <Badge className={`w-fit ${getRoleBadgeColor(user.role)} flex items-center space-x-1`}>
                        {getRoleIcon(user.role)}
                        <span className="font-medium capitalize">{user.role}</span>
                      </Badge>
                    </div>

                    {/* Status Field */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <Circle className="h-4 w-4 mr-2 text-gray-500" />
                        Status
                      </Label>
                      <div className="flex items-center space-x-2">
                        <Badge className={`w-fit ${getStatusInfo(currentStatus, !isManualOffline).color} flex items-center space-x-1`}>
                          {getStatusInfo(currentStatus, !isManualOffline).icon}
                          <span className="font-medium">{getStatusInfo(currentStatus, !isManualOffline).label}</span>
                        </Badge>
                        {!isEditingStatus && !isEditing && (
                          <Button
                            onClick={() => setIsEditingStatus(true)}
                            variant="ghost"
                            size="sm"
                            className="text-xs h-6"
                          >
                            {isManualOffline ? 'Go Online' : 'Go Offline'}
                          </Button>
                        )}
                      </div>
                      
                      {isEditingStatus && (
                        <div className="space-y-3 p-3 bg-gray-50 rounded-lg">
                          <div className="text-sm text-gray-600 mb-2">
                            Your status is automatically managed based on your schedule. You can manually set yourself as offline when on leave.
                          </div>
                          <div className="flex flex-col space-y-2">
                            {isManualOffline ? (
                              <Button
                                onClick={() => handleStatusUpdate('auto')}
                                disabled={isSavingStatus}
                                variant="default"
                                size="sm"
                                className="justify-start bg-green-600 hover:bg-green-700"
                              >
                                <Circle className="h-3 w-3 fill-green-500 text-green-500 mr-2" />
                                <span>Return to Automatic Status</span>
                                {isSavingStatus && (
                                  <LoadingSpinner size="sm" className="ml-2" />
                                )}
                              </Button>
                            ) : (
                              <Button
                                onClick={() => handleStatusUpdate('offline')}
                                disabled={isSavingStatus}
                                variant="outline"
                                size="sm"
                                className="justify-start border-gray-300 hover:bg-gray-50"
                              >
                                <Circle className="h-3 w-3 fill-gray-500 text-gray-500 mr-2" />
                                <span>Set Offline (Manual)</span>
                                {isSavingStatus && (
                                  <LoadingSpinner size="sm" className="ml-2" />
                                )}
                              </Button>
                            )}
                          </div>
                          <Button
                            onClick={() => setIsEditingStatus(false)}
                            variant="ghost"
                            size="sm"
                            disabled={isSavingStatus}
                          >
                            Cancel
                          </Button>
                        </div>
                      )}
                      
                      {statusError && (
                        <Alert className="border-red-200 bg-red-50">
                          <X className="h-4 w-4 text-red-600" />
                          <AlertDescription className="text-red-800">{statusError}</AlertDescription>
                        </Alert>
                      )}
                      
                      {statusSuccess && (
                        <Alert className="border-green-200 bg-green-50">
                          <Check className="h-4 w-4 text-green-600" />
                          <AlertDescription className="text-green-800">{statusSuccess}</AlertDescription>
                        </Alert>
                      )}
                    </div>

                    {/* Department Field */}
                    <div className="space-y-2">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <Building2 className="h-4 w-4 mr-2 text-gray-500" />
                        Department
                      </Label>
                      <p className="text-gray-900 font-medium">{user.departmentName}</p>
                    </div>

                    {/* Action Buttons for Editing */}
                    {isEditing && (
                      <div className="flex items-center space-x-3 pt-4">
                        <Button 
                          onClick={handleSave}
                          disabled={isSaving || !editedName.trim()}
                          className="bg-green-600 hover:bg-green-700 text-white"
                        >
                          {isSaving ? (
                            <>
                              <LoadingSpinner size="sm" className="mr-2" />
                              Saving...
                            </>
                          ) : (
                            <>
                              <Save className="h-4 w-4 mr-2" />
                              Save Changes
                            </>
                          )}
                        </Button>
                        <Button 
                          onClick={handleCancel}
                          variant="outline"
                          disabled={isSaving}
                        >
                          <X className="h-4 w-4 mr-2" />
                          Cancel
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* Notification Preferences Card */}
            <Card className="shadow-lg hover:shadow-xl transition-all duration-300">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <div>
                    <CardTitle className="text-xl font-semibold text-gray-900 flex items-center">
                      <Bell className="h-5 w-5 mr-2 text-blue-600" />
                      Notification Preferences
                    </CardTitle>
                    <CardDescription>Configure when and how you want to receive WhatsApp notifications</CardDescription>
                  </div>
                  {!isEditingNotifications && (
                    <Button 
                      onClick={handleEditNotifications}
                      variant="outline" 
                      size="sm"
                      className="hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
                    >
                      <Edit className="h-4 w-4 mr-2" />
                      Edit
                    </Button>
                  )}
                </div>
              </CardHeader>
              <CardContent className="space-y-6">
                {/* Success/Error Messages for Notifications */}
                {notificationSuccess && (
                  <Alert className="border-green-200 bg-green-50">
                    <Check className="h-4 w-4 text-green-600" />
                    <AlertDescription className="text-green-800">{notificationSuccess}</AlertDescription>
                  </Alert>
                )}

                {notificationError && (
                  <Alert className="border-red-200 bg-red-50">
                    <X className="h-4 w-4 text-red-600" />
                    <AlertDescription className="text-red-800">{notificationError}</AlertDescription>
                  </Alert>
                )}

                {/* Enable Notifications Toggle */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="space-y-1">
                      <Label className="text-sm font-medium text-gray-700 flex items-center">
                        <Bell className="h-4 w-4 mr-2 text-gray-500" />
                        Enable WhatsApp Notifications
                      </Label>
                      <p className="text-xs text-gray-500">
                        Receive daily schedule notifications on WhatsApp
                      </p>
                    </div>
                    {isEditingNotifications ? (
                      <Switch
                        checked={notificationPrefs.enabled}
                        onCheckedChange={(checked) => 
                          setNotificationPrefs(prev => ({ ...prev, enabled: checked }))
                        }
                        disabled={isSavingNotifications}
                      />
                    ) : (
                      <Badge 
                        variant={(user.notificationPreferences?.enabled !== false) ? "default" : "secondary"}
                        className={(user.notificationPreferences?.enabled !== false) ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}
                      >
                        {(user.notificationPreferences?.enabled !== false) ? "Enabled" : "Disabled"}
                      </Badge>
                    )}
                  </div>

                  {/* WhatsApp Number for Notifications */}
                  {(isEditingNotifications ? notificationPrefs.enabled : (user.notificationPreferences?.enabled !== false)) && (
                    <>
                      <div className="space-y-2">
                        <Label htmlFor="notification-whatsapp" className="text-sm font-medium text-gray-700 flex items-center">
                          <Phone className="h-4 w-4 mr-2 text-gray-500" />
                          WhatsApp Number for Notifications
                        </Label>
                        {isEditingNotifications ? (
                          <Input
                            id="notification-whatsapp"
                            type="tel"
                            value={notificationPrefs.whatsappNumber}
                            onChange={(e) => setNotificationPrefs(prev => ({ ...prev, whatsappNumber: e.target.value }))}
                            placeholder="Enter WhatsApp number (e.g., +91 9876543210)"
                            className="max-w-md focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                            disabled={isSavingNotifications}
                          />
                        ) : (
                          <p className="text-gray-900">
                            {user.notificationPreferences?.whatsappNumber || (
                              <span className="text-gray-500 italic">Not configured</span>
                            )}
                          </p>
                        )}
                      </div>

                      {/* Notification Time */}
                      <div className="space-y-2">
                        <Label className="text-sm font-medium text-gray-700 flex items-center">
                          <Clock className="h-4 w-4 mr-2 text-gray-500" />
                          Notification Time
                        </Label>
                        {isEditingNotifications ? (
                          <Select
                            value={notificationPrefs.notificationTime}
                            onValueChange={(value) => setNotificationPrefs(prev => ({ ...prev, notificationTime: value }))}
                            disabled={isSavingNotifications}
                          >
                            <SelectTrigger className="max-w-md">
                              <SelectValue placeholder="Select notification time" />
                            </SelectTrigger>
                            <SelectContent>
                              {generateTimeOptions().map((time) => (
                                <SelectItem key={time.value} value={time.value}>
                                  {time.label}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        ) : (
                          <p className="text-gray-900">
                            {user.notificationPreferences?.notificationTime ? 
                              new Date(`1970-01-01T${user.notificationPreferences.notificationTime}:00`).toLocaleTimeString('en-US', {
                                hour: 'numeric',
                                minute: '2-digit',
                                hour12: true
                              }) : (
                                <span className="text-gray-500 italic">Not configured</span>
                              )
                            }
                          </p>
                        )}
                        {isEditingNotifications && (
                          <p className="text-xs text-gray-500">
                            You'll receive notifications about tomorrow's schedule at this time
                          </p>
                        )}
                      </div>
                    </>
                  )}

                  {/* Test Notification Button - Only show when not editing and notifications are enabled */}
                  {!isEditingNotifications && (user.notificationPreferences?.enabled !== false) && user.notificationPreferences?.whatsappNumber && (
                    <div className="border-t pt-4">
                      <div className="flex items-center justify-between">
                        <div className="space-y-1">
                          <Label className="text-sm font-medium text-gray-700">Test Notification</Label>
                          <p className="text-xs text-gray-500">
                            Send a test notification to verify your WhatsApp setup
                          </p>
                        </div>
                        <Button 
                          onClick={handleSendTestNotification}
                          disabled={isSendingTest}
                          variant="outline"
                          size="sm"
                          className="hover:bg-blue-50 hover:border-blue-300 hover:text-blue-700 transition-colors"
                        >
                          {isSendingTest ? (
                            <>
                              <LoadingSpinner size="sm" className="mr-2" />
                              Sending...
                            </>
                          ) : (
                            <>
                              <Send className="h-4 w-4 mr-2" />
                              Send Test
                            </>
                          )}
                        </Button>
                      </div>
                    </div>
                  )}

                  {/* Action Buttons for Notifications */}
                  {isEditingNotifications && (
                    <div className="flex items-center space-x-3 pt-4">
                      <Button 
                        onClick={handleSaveNotifications}
                        disabled={isSavingNotifications}
                        className="bg-green-600 hover:bg-green-700 text-white"
                      >
                        {isSavingNotifications ? (
                          <>
                            <LoadingSpinner size="sm" className="mr-2" />
                            Saving...
                          </>
                        ) : (
                          <>
                            <Save className="h-4 w-4 mr-2" />
                            Save Preferences
                          </>
                        )}
                      </Button>
                      <Button 
                        onClick={handleCancelNotifications}
                        variant="outline"
                        disabled={isSavingNotifications}
                      >
                        <X className="h-4 w-4 mr-2" />
                        Cancel
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>

            {/* Account Information Card */}
            <Card className="shadow-lg hover:shadow-xl transition-all duration-300">
              <CardHeader>
                <CardTitle className="text-xl font-semibold text-gray-900">Account Information</CardTitle>
                <CardDescription>Additional details about your account</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">Account Created</Label>
                    <p className="text-gray-900">
                      {user.createdAt ? new Date(user.createdAt).toLocaleDateString('en-US', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric'
                      }) : 'N/A'}
                    </p>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-sm font-medium text-gray-700">User ID</Label>
                    <p className="text-gray-900 font-mono text-sm bg-gray-50 px-2 py-1 rounded">
                      {user._id}
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </DashboardLayout>
  )
}