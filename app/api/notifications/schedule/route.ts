import { NextResponse } from "next/server"
import { getDatabase } from "@/lib/mongodb"
import { whatsappService } from "@/lib/whatsapp"
import { User } from "@/lib/auth"
import { ObjectId } from "mongodb"

export async function POST() {
  try {
    const db = await getDatabase()
    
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

    for (const user of users) {
      try {
        // Check if it's time to send notification for this user
        const notificationTime = user.notificationPreferences?.notificationTime || "08:00"
        const currentTime = new Date().toLocaleTimeString('en-GB', { 
          hour: '2-digit', 
          minute: '2-digit' 
        })

        // Only send if current time matches notification time (with 5-minute window)
        if (!isTimeInWindow(currentTime, notificationTime, 5)) {
          continue
        }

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

        // Send notification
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
        const success = await whatsappService.sendDailyNotification(userTyped, timetables)
        
        if (success) {
          successCount++
          console.log(`Notification sent successfully to ${user.email}`)
        } else {
          failureCount++
          console.log(`Failed to send notification to ${user.email}`)
        }

        // Add small delay to avoid rate limiting
        await new Promise(resolve => setTimeout(resolve, 1000))

      } catch (userError) {
        failureCount++
        console.error(`Error processing user ${user.email}:`, userError)
      }
    }

    return NextResponse.json({
      message: "Scheduled notifications processed",
      successCount,
      failureCount,
      totalUsers: users.length
    }, { status: 200 })

  } catch (error) {
    console.error("Scheduled notifications error:", error)
    return NextResponse.json({ error: "Internal server error" }, { status: 500 })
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