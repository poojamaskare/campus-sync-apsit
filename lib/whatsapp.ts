import { User } from "@/lib/auth"
import { ObjectId } from "mongodb"
import { getDatabase } from "@/lib/mongodb"

export interface WhatsAppMessage {
  to: string
  body: string
  typing_time?: number
}

export interface TimetableSlot {
  _id?: string
  dayOfWeek: string
  startTime: string
  endTime: string
  title: string
  type: "lecture" | "lab" | "honors" | "mentoring" | "break" | "mini-project"
  room?: string
  batchName?: string
  subjectId?: string
  batchId?: string
  facultyUserId?: string
  faculty?: string
}

export interface Timetable {
  _id: string
  name: string
  description?: string
  slots: TimetableSlot[]
  organizationId: string
  createdBy: string
  assignedGroups: string[]
  createdAt: Date
}

export class WhatsAppService {
  private apiUrl: string
  private authToken: string

  constructor() {
    this.apiUrl = "https://gate.whapi.cloud/messages/text"
    this.authToken = process.env.WHAPI_TOKEN || ""
    
    if (!this.authToken) {
      throw new Error("WHAPI_TOKEN is not configured")
    }
  }

  // Helper function to hydrate faculty names in timetables
  async hydrateFacultyNames(timetables: Timetable[]): Promise<Timetable[]> {
    const db = await getDatabase()
    const uniqueFacultyIds: ObjectId[] = []
    const seen = new Set<string>()

    // Collect all unique faculty IDs from all timetables
    timetables.forEach(timetable => {
      timetable.slots.forEach(slot => {
        const facultyId = slot.facultyUserId
        if (facultyId && !seen.has(facultyId)) {
          seen.add(facultyId)
          try {
            uniqueFacultyIds.push(new ObjectId(facultyId))
          } catch {
            // ignore invalid IDs
          }
        }
      })
    })

    // Fetch faculty names if we have IDs
    let idToNameMap = new Map<string, string>()
    if (uniqueFacultyIds.length > 0) {
      const users = await db
        .collection("users")
        .find({ _id: { $in: uniqueFacultyIds } })
        .project({ _id: 1, name: 1 })
        .toArray()
      
      idToNameMap = new Map(users.map(u => [u._id.toString(), u.name]))
    }

    // Hydrate faculty names in all timetables
    return timetables.map(timetable => ({
      ...timetable,
      slots: timetable.slots.map(slot => {
        const facultyName = slot.facultyUserId ? idToNameMap.get(slot.facultyUserId) : undefined
        return facultyName ? { ...slot, faculty: facultyName } : slot
      })
    }))
  }

  async sendMessage(message: WhatsAppMessage): Promise<boolean> {
    try {
      console.log(`Attempting to send WhatsApp message to: ${message.to}`)
      console.log(`API URL: ${this.apiUrl}`)
      console.log(`Auth Token: ${this.authToken ? 'Present' : 'Missing'}`)
      
      const payload = {
        to: message.to,
        body: message.body,
        typing_time: message.typing_time || 0
      }
      
      console.log('Payload:', JSON.stringify(payload, null, 2))
      
      const response = await fetch(this.apiUrl, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.authToken}`,
          "Accept": "application/json"
        },
        body: JSON.stringify(payload)
      })

      const responseText = await response.text()
      console.log(`Response status: ${response.status}`)
      console.log(`Response body: ${responseText}`)

      if (!response.ok) {
        console.error(`WhatsApp API error: ${response.status} - ${responseText}`)
        return false
      }

      console.log(`WhatsApp message sent successfully to ${message.to}`)
      return true
    } catch (error) {
      console.error("Failed to send WhatsApp message:", error)
      return false
    }
  }

  formatDailyTimetable(user: User, todaySlots: TimetableSlot[], date: Date): string {
    const dayName = date.toLocaleDateString('en-US', { weekday: 'long' })
    const dateStr = date.toLocaleDateString('en-US', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric' 
    })

    let message = `🗓️ *Daily Schedule - ${dayName}*\n`
    message += `📅 ${dateStr}\n\n`

    if (todaySlots.length === 0) {
      if (user.role === 'student') {
        message += "✨ No classes scheduled for today!\nEnjoy your free day! 🎉"
      } else {
        message += "✨ No teaching sessions scheduled for today!\nEnjoy your free day! 🎉"
      }
      return message
    }

    // Sort slots by start time
    const sortedSlots = todaySlots.sort((a, b) => {
      const timeA = this.timeToMinutes(a.startTime)
      const timeB = this.timeToMinutes(b.startTime)
      return timeA - timeB
    })

    if (user.role === 'student') {
      message += "📚 *Your Classes Today:*\n\n"
      
      sortedSlots.forEach((slot, index) => {
        const emoji = this.getSlotEmoji(slot.type)
        message += `${index + 1}. ${emoji} *${slot.title}*\n`
        message += `   ⏰ ${this.formatTime(slot.startTime)} - ${this.formatTime(slot.endTime)}\n`
        
        if (slot.room) {
          message += `   📍 Room: ${slot.room}\n`
        }
        
        if (slot.batchName) {
          message += `   👥 Batch: ${slot.batchName}\n`
        }

        if (slot.faculty) {
          message += `   �‍🏫 Faculty: ${slot.faculty}\n`
        }
        
        message += `   �📝 Type: ${this.capitalizeFirst(slot.type)}\n\n`
      })
    } else {
      // Faculty/HOD get more detailed teaching schedule
      message += `👨‍🏫 *Your Teaching Schedule:*\n\n`
      
      sortedSlots.forEach((slot, index) => {
        const emoji = this.getSlotEmoji(slot.type)
        message += `${index + 1}. ${emoji} *${slot.title}*\n`
        message += `   ⏰ ${this.formatTime(slot.startTime)} - ${this.formatTime(slot.endTime)}\n`
        
        if (slot.room) {
          message += `   📍 Venue: ${slot.room}\n`
        }
        
        if (slot.batchName) {
          message += `   👥 Class: ${slot.batchName}\n`
        }
        
        message += `   📝 Session: ${this.capitalizeFirst(slot.type)}\n\n`
      })
    }

    message += "📋 *Quick Summary:*\n"
    const sessionWord = user.role === 'student' ? 'classes' : 'sessions'
    message += `📊 Total ${sessionWord}: ${sortedSlots.length}\n`
    
    if (sortedSlots.length > 0) {
      const firstWord = user.role === 'student' ? 'First class' : 'First session'
      const lastWord = user.role === 'student' ? 'Last class' : 'Last session'
      message += `🕐 ${firstWord}: ${this.formatTime(sortedSlots[0].startTime)}\n`
      message += `🕐 ${lastWord}: ${this.formatTime(sortedSlots[sortedSlots.length - 1].endTime)}\n`
    }

    const encouragement = user.role === 'student' ? 
      "🎯 Have a productive day ahead!" : 
      "🎯 Have a great teaching day!"
    message += `\n${encouragement}`
    return message
  }

  private getSlotEmoji(type: string): string {
    const emojiMap: Record<string, string> = {
      'lecture': '📖',
      'lab': '🔬',
      'honors': '🏆',
      'mentoring': '🤝',
      'break': '☕',
      'mini-project': '🛠️'
    }
    return emojiMap[type] || '📚'
  }

  private formatTime(time: string): string {
    const [hours, minutes] = time.split(':')
    const hour = parseInt(hours, 10)
    const min = minutes.padStart(2, '0')
    
    if (hour === 0) return `12:${min} AM`
    if (hour < 12) return `${hour}:${min} AM`
    if (hour === 12) return `12:${min} PM`
    return `${hour - 12}:${min} PM`
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number)
    return hours * 60 + minutes
  }

  private capitalizeFirst(str: string): string {
    return str.charAt(0).toUpperCase() + str.slice(1)
  }

  async sendDailyNotification(user: User, timetables: Timetable[]): Promise<boolean> {
    // Get user's WhatsApp number from notification preferences - filter out empty strings
    const prefWhatsApp = user.notificationPreferences?.whatsappNumber?.trim()
    const mainWhatsApp = user.whatsappNumber?.trim()
    const whatsappNumber = (prefWhatsApp && prefWhatsApp !== '') ? prefWhatsApp : 
                          (mainWhatsApp && mainWhatsApp !== '') ? mainWhatsApp : null
    
    if (!whatsappNumber) {
      console.log(`No WhatsApp number found for user ${user.email}`)
      return false
    }

    // Hydrate faculty names in timetables
    const hydratedTimetables = await this.hydrateFacultyNames(timetables)

    // Get today's date and day
    const today = new Date()
    const todayDayName = today.toLocaleDateString('en-US', { weekday: 'long' })

    // Extract today's slots from all assigned timetables
    const todaySlots: TimetableSlot[] = []
    
    hydratedTimetables.forEach(timetable => {
      const daySlots = timetable.slots.filter(slot => 
        slot.dayOfWeek === todayDayName
      )
      todaySlots.push(...daySlots)
    })

    // Filter slots based on user role
    let filteredSlots: TimetableSlot[] = []
    
    if (user.role === 'student') {
      // Students get all their assigned slots
      filteredSlots = todaySlots
    } else if (user.role === 'faculty' || user.role === 'hod') {
      // Faculty/HOD only get slots where they are the instructor
      filteredSlots = todaySlots.filter(slot => {
        // Check if the faculty name matches the user's name
        // Also check facultyUserId if available for more accurate matching
        return (
          slot.faculty === user.name ||
          slot.facultyUserId === user._id ||
          // Fallback: check if the user's name appears in the slot title or description
          (slot.title && slot.title.toLowerCase().includes(user.name.toLowerCase()))
        )
      })
      
      console.log(`Filtered ${filteredSlots.length} slots for faculty ${user.name} from ${todaySlots.length} total slots`)
    } else {
      filteredSlots = todaySlots
    }

    // Format and send the message
    const messageBody = this.formatDailyTimetable(user, filteredSlots, today)
    
    return await this.sendMessage({
      to: whatsappNumber,
      body: messageBody
    })
  }

  // Meeting invitation methods
  formatMeetingInvitation(meeting: any): string {
    const meetingDate = new Date(meeting.dateTime);
    const timeString = meetingDate.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata'
    });
    
    const dateString = meetingDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Kolkata'
    });

    return `📋 *Meeting Invitation*

📝 *Title:* ${meeting.title}
${meeting.description ? `📄 *Description:* ${meeting.description}\n` : ''}📅 *Date:* ${dateString}
⏰ *Time:* ${timeString}
⏱️ *Duration:* ${meeting.duration || 60} minutes
👤 *Organized by:* ${meeting.creator?.name || 'Unknown'}

🔗 *Action Required:*
Please check your dashboard to ACCEPT or DECLINE this meeting invitation.

📱 Login to Campus Sync to respond to this invitation.`;
  }

  formatMeetingReminder(meeting: any): string {
    const meetingDate = new Date(meeting.dateTime);
    const timeString = meetingDate.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
      hour12: true,
      timeZone: 'Asia/Kolkata'
    });
    
    const dateString = meetingDate.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      timeZone: 'Asia/Kolkata'
    });

    return `⏰ *Meeting Reminder*

🔔 Your meeting is starting in 15 minutes!

📝 *Title:* ${meeting.title}
${meeting.description ? `📄 *Description:* ${meeting.description}\n` : ''}📅 *Date:* ${dateString}
⏰ *Time:* ${timeString}
⏱️ *Duration:* ${meeting.duration || 60} minutes

📱 Please be ready to join the meeting.`;
  }

  async sendMeetingInvitation(meeting: any, attendeesWithUsers: any[]): Promise<boolean> {
    console.log(`WhatsApp Service: Sending meeting invitations for ${meeting.title}`);
    console.log(`Total attendees to notify: ${attendeesWithUsers.length}`);

    if (attendeesWithUsers.length === 0) {
      console.log('No attendees with WhatsApp numbers to notify');
      return true;
    }

    let allSent = true;
    const message = this.formatMeetingInvitation(meeting);

    for (const attendeeWithUser of attendeesWithUsers) {
      const user = attendeeWithUser.user;
      
      if (!user?.whatsappNumber) {
        console.log(`No WhatsApp number for ${user?.name || 'unknown user'}`);
        continue;
      }

      console.log(`Processing attendee: ${user.name}, WhatsApp: ${user.whatsappNumber}`);
      console.log(`Sending WhatsApp to ${user.whatsappNumber}`);

      const sent = await this.sendMessage({
        to: user.whatsappNumber,
        body: message
      });

      if (sent) {
        console.log(`Meeting invitation sent successfully to ${user.name}`);
      } else {
        console.log(`Failed to send meeting invitation to ${user.name}`);
        allSent = false;
      }
    }

    console.log(`WhatsApp invitations summary: ${allSent ? 'All sent successfully' : 'Some failed'}`);
    return allSent;
  }

  async sendMeetingReminder(meeting: any, attendeesWithUsers: any[]): Promise<boolean> {
    console.log(`WhatsApp Service: Sending meeting reminders for ${meeting.title}`);
    console.log(`Total attendees to notify: ${attendeesWithUsers.length}`);

    if (attendeesWithUsers.length === 0) {
      console.log('No attendees with WhatsApp numbers to notify');
      return true;
    }

    let allSent = true;
    const message = this.formatMeetingReminder(meeting);

    for (const attendeeWithUser of attendeesWithUsers) {
      const user = attendeeWithUser.user;
      
      if (!user?.whatsappNumber) {
        console.log(`No WhatsApp number for ${user?.name || 'unknown user'}`);
        continue;
      }

      console.log(`Sending meeting reminder to ${user.name} (${user.whatsappNumber})`);

      const sent = await this.sendMessage({
        to: user.whatsappNumber,
        body: message
      });

      if (sent) {
        console.log(`Meeting reminder sent successfully to ${user.name}`);
      } else {
        console.log(`Failed to send meeting reminder to ${user.name}`);
        allSent = false;
      }
    }

    console.log(`Meeting reminders summary: ${allSent ? 'All sent successfully' : 'Some failed'}`);
    return allSent;
  }
}

export const whatsappService = new WhatsAppService()