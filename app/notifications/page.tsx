"use client"

import React, { useState, useEffect } from "react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Alert, AlertDescription } from "@/components/ui/alert"
import { LoadingSpinner } from "@/components/ui/loading-spinner"
import { Bell, Clock, MessageSquare, Users, CheckCircle, XCircle, Send, Eye } from "lucide-react"
import DashboardLayout from "@/components/dashboard-layout"
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb"
import Link from "next/link"

interface NotificationPreview {
  preview: string
  slotsCount: number
  dayOfWeek: string
  date: string
  user: {
    name: string
    role: string
    whatsappNumber: string
    notificationTime: string
    notificationsEnabled: boolean
  }
  slots: Array<{
    title: string
    type: string
    startTime: string
    endTime: string
    room: string
    batchName: string
  }>
}

export default function NotificationsPage() {
  const [preview, setPreview] = useState<NotificationPreview | null>(null)
  const [isLoadingPreview, setIsLoadingPreview] = useState(false)
  const [isSendingTest, setIsSendingTest] = useState(false)
  const [error, setError] = useState("")
  const [success, setSuccess] = useState("")

  const loadPreview = async () => {
    setIsLoadingPreview(true)
    setError("")

    try {
      const response = await fetch('/api/notifications/preview')
      const data = await response.json()

      if (response.ok) {
        setPreview(data)
      } else {
        setError(data.error || "Failed to load notification preview")
      }
    } catch (error) {
      setError("An error occurred while loading preview")
      console.error("Preview error:", error)
    } finally {
      setIsLoadingPreview(false)
    }
  }

  const sendTestNotification = async () => {
    setIsSendingTest(true)
    setError("")
    setSuccess("")

    try {
      const response = await fetch('/api/notifications/daily', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
      })

      const data = await response.json()

      if (response.ok) {
        setSuccess("Test notification sent successfully! Check your WhatsApp.")
        setTimeout(() => setSuccess(""), 5000)
      } else {
        setError(data.error || "Failed to send test notification")
      }
    } catch (error) {
      setError("An error occurred while sending test notification")
      console.error("Test notification error:", error)
    } finally {
      setIsSendingTest(false)
    }
  }

  useEffect(() => {
    loadPreview()
  }, [])

  const formatTime = (time: string) => {
    const [hours, minutes] = time.split(':')
    const hour = parseInt(hours, 10)
    const min = minutes.padStart(2, '0')
    
    if (hour === 0) return `12:${min} AM`
    if (hour < 12) return `${hour}:${min} AM`
    if (hour === 12) return `12:${min} PM`
    return `${hour - 12}:${min} PM`
  }

  return (
    <DashboardLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <Breadcrumb>
              <BreadcrumbList>
                <BreadcrumbItem>
                  <BreadcrumbLink asChild>
                    <Link href="/home">Home</Link>
                  </BreadcrumbLink>
                </BreadcrumbItem>
                <BreadcrumbSeparator />
                <BreadcrumbPage>WhatsApp Notifications</BreadcrumbPage>
              </BreadcrumbList>
            </Breadcrumb>
            <div className="mt-2">
              <h1 className="text-3xl font-bold text-gray-900">WhatsApp Notifications</h1>
              <p className="text-gray-600">Manage and preview your daily timetable notifications</p>
            </div>
          </div>
          <div className="flex items-center space-x-3">
            <Button onClick={loadPreview} variant="outline" disabled={isLoadingPreview}>
              {isLoadingPreview ? (
                <LoadingSpinner size="sm" className="mr-2" />
              ) : (
                <Eye className="h-4 w-4 mr-2" />
              )}
              Refresh Preview
            </Button>
          </div>
        </div>

        {/* Error/Success Messages */}
        {error && (
          <Alert className="border-red-200 bg-red-50">
            <XCircle className="h-4 w-4 text-red-600" />
            <AlertDescription className="text-red-800">{error}</AlertDescription>
          </Alert>
        )}

        {success && (
          <Alert className="border-green-200 bg-green-50">
            <CheckCircle className="h-4 w-4 text-green-600" />
            <AlertDescription className="text-green-800">{success}</AlertDescription>
          </Alert>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Notification Settings Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Bell className="h-5 w-5 mr-2 text-blue-600" />
                Notification Settings
              </CardTitle>
              <CardDescription>Your current WhatsApp notification configuration</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              {preview ? (
                <>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <p className="text-sm font-medium text-gray-700">Status</p>
                      <Badge 
                        variant={preview.user.notificationsEnabled ? "default" : "secondary"}
                        className={preview.user.notificationsEnabled ? "bg-green-100 text-green-800" : "bg-gray-100 text-gray-800"}
                      >
                        {preview.user.notificationsEnabled ? "Enabled" : "Disabled"}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Role</p>
                      <Badge variant="outline" className="capitalize">
                        {preview.user.role}
                      </Badge>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">WhatsApp Number</p>
                      <p className="text-sm text-gray-900">
                        {preview.user.whatsappNumber || "Not configured"}
                      </p>
                    </div>
                    <div>
                      <p className="text-sm font-medium text-gray-700">Notification Time</p>
                      <p className="text-sm text-gray-900">
                        {formatTime(preview.user.notificationTime)}
                      </p>
                    </div>
                  </div>
                  
                  {preview.user.notificationsEnabled && preview.user.whatsappNumber && (
                    <div className="border-t pt-4">
                      <Button 
                        onClick={sendTestNotification} 
                        disabled={isSendingTest}
                        className="w-full"
                      >
                        {isSendingTest ? (
                          <>
                            <LoadingSpinner size="sm" className="mr-2" />
                            Sending Test...
                          </>
                        ) : (
                          <>
                            <Send className="h-4 w-4 mr-2" />
                            Send Test Notification
                          </>
                        )}
                      </Button>
                    </div>
                  )}

                  {(!preview.user.notificationsEnabled || !preview.user.whatsappNumber) && (
                    <div className="border-t pt-4">
                      <p className="text-sm text-amber-600 mb-2">
                        Configure your WhatsApp notifications in your profile to enable testing.
                      </p>
                      <Button asChild variant="outline">
                        <Link href="/profile">
                          <Bell className="h-4 w-4 mr-2" />
                          Configure Notifications
                        </Link>
                      </Button>
                    </div>
                  )}
                </>
              ) : (
                <div className="text-center py-4">
                  <LoadingSpinner size="lg" />
                  <p className="text-sm text-gray-500 mt-2">Loading settings...</p>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Today's Schedule Overview */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center">
                <Clock className="h-5 w-5 mr-2 text-green-600" />
                Today's Schedule
              </CardTitle>
              <CardDescription>
                {preview ? `${preview.dayOfWeek}, ${preview.date}` : "Loading..."}
              </CardDescription>
            </CardHeader>
            <CardContent>
              {preview ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-gray-700">Total Sessions</span>
                    <Badge variant="outline">{preview.slotsCount}</Badge>
                  </div>
                  
                  {preview.slotsCount > 0 ? (
                    <div className="space-y-2">
                      {preview.slots.slice(0, 3).map((slot, index) => (
                        <div key={index} className="flex items-center justify-between text-sm border-l-2 border-blue-200 pl-3">
                          <div>
                            <span className="font-medium">{slot.title}</span>
                            <span className="text-gray-500 ml-2">({slot.type})</span>
                          </div>
                          <span className="text-gray-600">
                            {formatTime(slot.startTime)} - {formatTime(slot.endTime)}
                          </span>
                        </div>
                      ))}
                      {preview.slotsCount > 3 && (
                        <p className="text-xs text-gray-500 pl-3">
                          +{preview.slotsCount - 3} more sessions
                        </p>
                      )}
                    </div>
                  ) : (
                    <p className="text-gray-500 text-center py-4">
                      No classes scheduled for today! 🎉
                    </p>
                  )}
                </div>
              ) : (
                <div className="text-center py-4">
                  <LoadingSpinner size="lg" />
                  <p className="text-sm text-gray-500 mt-2">Loading schedule...</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Message Preview */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center">
              <MessageSquare className="h-5 w-5 mr-2 text-purple-600" />
              Message Preview
            </CardTitle>
            <CardDescription>
              This is how your WhatsApp notification will appear
            </CardDescription>
          </CardHeader>
          <CardContent>
            {preview ? (
              <div className="bg-gray-50 rounded-lg p-4 border-l-4 border-green-500">
                <pre className="whitespace-pre-wrap text-sm text-gray-800 font-mono">
                  {preview.preview}
                </pre>
              </div>
            ) : (
              <div className="text-center py-8">
                <LoadingSpinner size="lg" />
                <p className="text-sm text-gray-500 mt-2">Loading preview...</p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </DashboardLayout>
  )
}