import { NextRequest, NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { whatsappService } from "@/lib/whatsapp"
import { User } from "@/lib/auth"
import { ObjectId } from "mongodb"

export async function GET(request: NextRequest) {
  try {
    const authHeader = process.env.CRON_SECRET
    const requestAuth = new URL(request.url).searchParams.get('secret')
    
    if (!authHeader || requestAuth !== authHeader) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 })
    }

    const db = await getDatabase()
    const now = new Date()
    const currentTime = now.toLocaleTimeString('en-GB', { 
      hour: '2-digit', 
      minute: '2-digit' 
    })

    console.log(`Starting cron job at ${currentTime}`)
    
    // Get all users with WhatsApp notifications enabled
    const users = await db
      .collection("users")
      .find({
        $or: [
          { "notificationPreferences.whatsappNumber": { $exists: true, $nin: ["", null] } },
          { "whatsappNumber": { $exists: true, $nin: ["", null] } }
        ],
        "notificationPreferences.enabled": { $ne: false }
      })
      .toArray()

    console.log(`Found ${users.length} users with WhatsApp notifications enabled`)

    let successCount = 0
    let failureCount = 0
    const processedUsers = []

    for (const user of users) {
      try {
        // Check if it's time to send notification for this user
        const notificationTime = user.notificationPreferences?.notificationTime || "08:00"
        
        // Only send if current time matches notification time (with 10-minute window)
        if (!isTimeInWindow(currentTime, notificationTime, 10)) {
          continue
        }

        console.log(`Processing notification for user: ${user.email} at scheduled time: ${notificationTime}`)

        // Get user's timetables
        let timetables: any[] = []

        if (user.role === "hod") {
          // HOD sees all timetables in their organization
          if (user.organizationId) {
            const orgId = typeof user.organizationId === 'string' 
              ? new ObjectId(user.organizationId) 
              : user.organizationId
            timetables = await db
              .collection("timetables")
              .find({ organizationId: orgId })
              .toArray()
          }
        } else {
          // Students/Faculty see timetables assigned to their groups
          const memberships = await db
            .collection("memberships")
            .find({ userId: new ObjectId(user._id) })
            .toArray()

          const groupIds = memberships.map((m) => m.groupId)
          if (groupIds.length > 0) {
            timetables = await db
              .collection("timetables")
              .find({ assignedGroups: { $in: groupIds } })
              .toArray()
          }
        }

        // Convert user document to User type
        const userTyped = {
          _id: user._id.toString(),
          name: user.name,
          email: user.email,
          role: user.role,
          departmentName: user.departmentName,
          organizationId: user.organizationId?.toString(),
          whatsappNumber: user.whatsappNumber,
          notificationPreferences: user.notificationPreferences,
          createdAt: user.createdAt
        } as User

        // Send notification
        const success = await whatsappService.sendDailyNotification(userTyped, timetables)
        
        if (success) {
          successCount++
          processedUsers.push({ email: user.email, status: 'success' })
          console.log(`Notification sent successfully to ${user.email}`)
        } else {
          failureCount++
          processedUsers.push({ email: user.email, status: 'failed' })
          console.log(`Failed to send notification to ${user.email}`)
        }

        // Add small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1500))

      } catch (userError: any) {
        failureCount++
        processedUsers.push({ email: user.email, status: 'error', error: userError?.message || 'Unknown error' })
        console.error(`Error processing user ${user.email}:`, userError)
      }
    }

    const response = {
      message: "Cron job completed",
      timestamp: now.toISOString(),
      currentTime,
      totalUsers: users.length,
      successCount,
      failureCount,
      processedUsers
    }

    console.log('Cron job summary:', response)

    return NextResponse.json(response, { status: 200 })

  } catch (error: any) {
    console.error("Cron job error:", error)
    return NextResponse.json({ 
      error: "Internal server error", 
      details: error?.message || 'Unknown error',
      timestamp: new Date().toISOString()
    }, { status: 500 })
  }
}

function isTimeInWindow(currentTime: string, targetTime: string, windowMinutes: number): boolean {
  const [currentHour, currentMinute] = currentTime.split(':').map(Number)
  const [targetHour, targetMinute] = targetTime.split(':').map(Number)
  
  const currentTotalMinutes = currentHour * 60 + currentMinute
  const targetTotalMinutes = targetHour * 60 + targetMinute
  
  const difference = Math.abs(currentTotalMinutes - targetTotalMinutes)
  
  return difference <= windowMinutes
}