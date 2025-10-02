import jsPDF from 'jspdf'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

export async function exportTimetableToPDF(timetableData: any, filename: string = 'timetable.pdf') {
  try {
    if (!timetableData || !timetableData.slots) {
      throw new Error('Invalid timetable data provided')
    }

    // Create PDF with proper table structure
    const pdf = new jsPDF('l', 'mm', 'a4') // landscape orientation
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const margin = 15
    
    // Set fonts
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(18)
    
    // Add title
    const title = timetableData.name || 'Timetable'
    const titleWidth = pdf.getTextWidth(title)
    pdf.text(title, (pageWidth - titleWidth) / 2, margin + 12)
    
    // Add description if exists
    if (timetableData.description) {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(11)
      const descWidth = pdf.getTextWidth(timetableData.description)
      pdf.text(timetableData.description, (pageWidth - descWidth) / 2, margin + 25)
    }
    
    // Add metadata
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    const metaText = `${timetableData.slots.length} time slots • Generated on ${new Date().toLocaleDateString()}`
    const metaWidth = pdf.getTextWidth(metaText)
    pdf.text(metaText, (pageWidth - metaWidth) / 2, margin + 35)
    
    // Extract time slots and organize data
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    const timeSlots = new Set<string>()
    const slotsByDayAndTime: { [key: string]: { [key: string]: any[] } } = {}
    
    // Initialize the data structure
    days.forEach(day => {
      slotsByDayAndTime[day] = {}
    })
    
    // Process slots
    timetableData.slots.forEach((slot: any) => {
      timeSlots.add(slot.startTime)
      if (!slotsByDayAndTime[slot.dayOfWeek]) {
        slotsByDayAndTime[slot.dayOfWeek] = {}
      }
      if (!slotsByDayAndTime[slot.dayOfWeek][slot.startTime]) {
        slotsByDayAndTime[slot.dayOfWeek][slot.startTime] = []
      }
      slotsByDayAndTime[slot.dayOfWeek][slot.startTime].push(slot)
    })
    
    // Sort time slots
    const sortedTimeSlots = Array.from(timeSlots).sort((a, b) => {
      const [aHours, aMinutes] = a.split(':').map(Number)
      const [bHours, bMinutes] = b.split(':').map(Number)
      return (aHours * 60 + aMinutes) - (bHours * 60 + bMinutes)
    })
    
    // Helper function to format time to AM/PM
    const formatTimeToAMPM = (time: string) => {
      const [hours, minutes] = time.split(':').map(Number)
      const period = hours >= 12 ? 'PM' : 'AM'
      const displayHours = hours % 12 || 12
      return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`
    }
    
    // Helper function to get color for slot type
    const getSlotColor = (type: string) => {
      switch (type.toLowerCase()) {
        case 'lab': return [230, 247, 238] // Green
        case 'break': return [245, 245, 245] // Gray
        case 'honors': return [243, 232, 255] // Purple
        case 'mentoring': return [255, 237, 213] // Orange
        case 'mini-project': return [230, 255, 255] // Teal
        default: return [230, 243, 255] // Blue (lecture)
      }
    }
    
    // Create table
    const startY = margin + 50
    const tableWidth = pageWidth - (margin * 2)
    const colWidth = tableWidth / 8 // 8 columns (time + 7 days)
    const baseRowHeight = 20
    
    let currentY = startY
    
    // Draw table headers
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(10)
    pdf.setFillColor(240, 240, 240) // Light gray background
    
    // Time column header
    pdf.rect(margin, currentY, colWidth, baseRowHeight, 'F')
    pdf.setDrawColor(200, 200, 200)
    pdf.rect(margin, currentY, colWidth, baseRowHeight, 'S')
    pdf.text('Time', margin + colWidth/2 - pdf.getTextWidth('Time')/2, currentY + 13)
    
    // Day headers
    days.forEach((day, index) => {
      const x = margin + colWidth * (index + 1)
      pdf.rect(x, currentY, colWidth, baseRowHeight, 'F')
      pdf.rect(x, currentY, colWidth, baseRowHeight, 'S')
      const dayText = day.substring(0, 3).toUpperCase()
      pdf.text(dayText, x + colWidth/2 - pdf.getTextWidth(dayText)/2, currentY + 13)
    })
    
    currentY += baseRowHeight
    
    // Draw time slots and data
    pdf.setFont('helvetica', 'normal')
    
    sortedTimeSlots.forEach((timeSlot, rowIndex) => {
      // Calculate row height based on maximum slots in any day for this time
      let maxSlotsInRow = 1
      let maxContentHeight = baseRowHeight
      
      days.forEach(day => {
        const slotsForTime = slotsByDayAndTime[day][timeSlot] || []
        maxSlotsInRow = Math.max(maxSlotsInRow, slotsForTime.length)
        
        // Calculate content height needed for slots with batch info
        slotsForTime.forEach(slot => {
          let contentHeight = 15 // Base height for title
          if (slot.type !== 'break' && slot.type !== 'mini-project') {
            if (slot.faculty) contentHeight += 8 // Faculty line
            if (slot.batchName) contentHeight += 7 // Batch line  
            if (slot.room) contentHeight += 7 // Room line
          }
          maxContentHeight = Math.max(maxContentHeight, contentHeight + 5) // Add padding
        })
      })
      
      const rowHeight = Math.max(baseRowHeight, maxSlotsInRow * maxContentHeight)
      
      // Check if we need a new page
      if (currentY + rowHeight > pageHeight - margin) {
        pdf.addPage()
        currentY = margin
        
        // Redraw headers on new page
        pdf.setFont('helvetica', 'bold')
        pdf.setFillColor(240, 240, 240)
        
        pdf.rect(margin, currentY, colWidth, baseRowHeight, 'F')
        pdf.rect(margin, currentY, colWidth, baseRowHeight, 'S')
        pdf.text('Time', margin + colWidth/2 - pdf.getTextWidth('Time')/2, currentY + 13)
        
        days.forEach((day, index) => {
          const x = margin + colWidth * (index + 1)
          pdf.rect(x, currentY, colWidth, baseRowHeight, 'F')
          pdf.rect(x, currentY, colWidth, baseRowHeight, 'S')
          const dayText = day.substring(0, 3).toUpperCase()
          pdf.text(dayText, x + colWidth/2 - pdf.getTextWidth(dayText)/2, currentY + 13)
        })
        
        currentY += baseRowHeight
        pdf.setFont('helvetica', 'normal')
      }
      
      // Time column
      pdf.setFillColor(248, 248, 248)
      pdf.rect(margin, currentY, colWidth, rowHeight, 'F')
      pdf.setDrawColor(200, 200, 200)
      pdf.rect(margin, currentY, colWidth, rowHeight, 'S')
      
      pdf.setFontSize(9)
      const timeText = formatTimeToAMPM(timeSlot)
      pdf.text(timeText, margin + colWidth/2 - pdf.getTextWidth(timeText)/2, currentY + rowHeight/2 + 2)
      
      // Day columns
      days.forEach((day, dayIndex) => {
        const x = margin + colWidth * (dayIndex + 1)
        const slotsForTime = slotsByDayAndTime[day][timeSlot] || []
        
        if (slotsForTime.length === 0) {
          // Empty cell
          pdf.setFillColor(255, 255, 255)
          pdf.rect(x, currentY, colWidth, rowHeight, 'F')
          pdf.rect(x, currentY, colWidth, rowHeight, 'S')
        } else {
          // Cell with slots
          const slotHeight = rowHeight / slotsForTime.length
          
          slotsForTime.forEach((slot, slotIndex) => {
            const slotY = currentY + (slotIndex * slotHeight)
            const color = getSlotColor(slot.type)
            
            pdf.setFillColor(color[0], color[1], color[2])
            pdf.rect(x, slotY, colWidth, slotHeight, 'F')
            pdf.rect(x, slotY, colWidth, slotHeight, 'S')
            
            // Add slot text
            pdf.setFontSize(8)
            pdf.setTextColor(0, 0, 0)
            
            const title = slot.abbreviation || slot.title || slot.type
            const maxWidth = colWidth - 4
            
            // Title
            if (title) {
              const titleLines = pdf.splitTextToSize(title, maxWidth)
              pdf.text(titleLines[0], x + 2, slotY + 8)
            }
            
            // Faculty and batch info (if not break or mini-project)
            if (slot.type !== 'break' && slot.type !== 'mini-project') {
              let detailsY = slotY + 14
              
              // Faculty
              if (slot.faculty) {
                pdf.setFontSize(7)
                const facultyLines = pdf.splitTextToSize(slot.faculty, maxWidth)
                pdf.text(facultyLines[0], x + 2, detailsY)
                detailsY += 6
              }
              
              // Batch
              if (slot.batchName) {
                pdf.setFontSize(6)
                pdf.setTextColor(60, 60, 60) // Slightly lighter for batch
                const batchText = `Batch: ${slot.batchName}`
                const batchLines = pdf.splitTextToSize(batchText, maxWidth)
                pdf.text(batchLines[0], x + 2, detailsY)
                detailsY += 5
                pdf.setTextColor(0, 0, 0) // Reset color
              }
              
              // Room number
              if (slot.room) {
                pdf.setFontSize(6)
                pdf.setTextColor(60, 60, 60) // Slightly lighter for room
                pdf.text(`Room ${slot.room}`, x + 2, detailsY)
                pdf.setTextColor(0, 0, 0) // Reset color
              }
            }
          })
        }
      })
      
      currentY += rowHeight
    })
    
    // Add footer
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(100, 100, 100)
    const footerText = `CampusSync • Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`
    const footerWidth = pdf.getTextWidth(footerText)
    pdf.text(footerText, (pageWidth - footerWidth) / 2, pageHeight - 8)
    
    // Save the PDF
    pdf.save(filename)
    
  } catch (error) {
    console.error('Error exporting timetable to PDF:', error)
    
    if (error instanceof Error) {
      throw new Error(`Failed to export timetable to PDF: ${error.message}`)
    } else {
      throw new Error('Failed to export timetable to PDF: Unknown error occurred')
    }
  }
}

export async function exportCalendarToPDF(calendarData: any, filename: string = 'calendar.pdf') {
  try {
    if (!calendarData || !calendarData.assignments) {
      throw new Error('Invalid calendar data provided')
    }

    // Create PDF with proper structure
    const pdf = new jsPDF('p', 'mm', 'a4') // portrait orientation for calendar
    const pageWidth = pdf.internal.pageSize.getWidth()
    const pageHeight = pdf.internal.pageSize.getHeight()
    const margin = 15
    
    // Set fonts
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(18)
    
    // Add title
    const title = calendarData.name || 'Calendar'
    const titleWidth = pdf.getTextWidth(title)
    pdf.text(title, (pageWidth - titleWidth) / 2, margin + 12)
    
    // Add description if exists
    if (calendarData.description) {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(11)
      const descWidth = pdf.getTextWidth(calendarData.description)
      pdf.text(calendarData.description, (pageWidth - descWidth) / 2, margin + 25)
    }
    
    // Add metadata
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9)
    const metaText = `${calendarData.assignments.length} assignments • Generated on ${new Date().toLocaleDateString()}`
    const metaWidth = pdf.getTextWidth(metaText)
    pdf.text(metaText, (pageWidth - metaWidth) / 2, margin + 35)
    
    let currentY = margin + 50
    
    // Group assignments by date
    const assignmentsByDate: { [key: string]: any[] } = {}
    calendarData.assignments.forEach((assignment: any) => {
      const dateKey = new Date(assignment.date).toLocaleDateString()
      if (!assignmentsByDate[dateKey]) {
        assignmentsByDate[dateKey] = []
      }
      assignmentsByDate[dateKey].push(assignment)
    })
    
    // Sort dates
    const sortedDates = Object.keys(assignmentsByDate).sort((a, b) => {
      return new Date(a).getTime() - new Date(b).getTime()
    })
    
    // Helper function to get color for assignment type
    const getAssignmentColor = (type: string) => {
      switch (type?.toLowerCase()) {
        case 'exam': return [255, 230, 230] // Light red
        case 'assignment': return [230, 243, 255] // Light blue
        case 'project': return [230, 255, 230] // Light green
        case 'quiz': return [255, 245, 230] // Light orange
        default: return [245, 245, 245] // Light gray
      }
    }
    
    // Draw assignments
    pdf.setFont('helvetica', 'normal')
    
    sortedDates.forEach((dateString, dateIndex) => {
      const assignments = assignmentsByDate[dateString]
      
      // Check if we need a new page
      const neededHeight = 30 + (assignments.length * 25)
      if (currentY + neededHeight > pageHeight - margin) {
        pdf.addPage()
        currentY = margin + 20
      }
      
      // Date header
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(12)
      pdf.setFillColor(240, 240, 240)
      pdf.rect(margin, currentY, pageWidth - (margin * 2), 20, 'F')
      pdf.setDrawColor(200, 200, 200)
      pdf.rect(margin, currentY, pageWidth - (margin * 2), 20, 'S')
      
      const date = new Date(dateString)
      const dayName = date.toLocaleDateString('en-US', { weekday: 'long' })
      const formattedDate = `${dayName}, ${dateString}`
      pdf.text(formattedDate, margin + 5, currentY + 13)
      
      currentY += 20
      
      // Assignments for this date
      pdf.setFont('helvetica', 'normal')
      assignments.forEach((assignment, index) => {
        const assignmentHeight = 20
        const color = getAssignmentColor(assignment.type)
        
        // Assignment background
        pdf.setFillColor(color[0], color[1], color[2])
        pdf.rect(margin + 10, currentY, pageWidth - (margin * 2) - 10, assignmentHeight, 'F')
        pdf.setDrawColor(220, 220, 220)
        pdf.rect(margin + 10, currentY, pageWidth - (margin * 2) - 10, assignmentHeight, 'S')
        
        // Assignment title
        pdf.setFontSize(10)
        pdf.setFont('helvetica', 'bold')
        pdf.text(assignment.title || 'Untitled Assignment', margin + 15, currentY + 8)
        
        // Assignment details
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(8)
        let detailsText = ''
        if (assignment.subject) detailsText += `Subject: ${assignment.subject}`
        if (assignment.type) detailsText += ` • Type: ${assignment.type}`
        if (assignment.faculty) detailsText += ` • Faculty: ${assignment.faculty}`
        
        if (detailsText) {
          pdf.text(detailsText, margin + 15, currentY + 15)
        }
        
        // Description if available
        if (assignment.description) {
          pdf.setFontSize(7)
          const descLines = pdf.splitTextToSize(assignment.description, pageWidth - (margin * 2) - 30)
          pdf.text(descLines[0], margin + 15, currentY + 18)
        }
        
        currentY += assignmentHeight + 2
      })
      
      currentY += 10 // Space between dates
    })
    
    // Add footer
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    pdf.setTextColor(100, 100, 100)
    const footerText = `CampusSync • Generated on ${new Date().toLocaleDateString()} at ${new Date().toLocaleTimeString()}`
    const footerWidth = pdf.getTextWidth(footerText)
    pdf.text(footerText, (pageWidth - footerWidth) / 2, pageHeight - 8)
    
    // Save the PDF
    pdf.save(filename)
    
  } catch (error) {
    console.error('Error exporting calendar to PDF:', error)
    
    if (error instanceof Error) {
      throw new Error(`Failed to export calendar to PDF: ${error.message}`)
    } else {
      throw new Error('Failed to export calendar to PDF: Unknown error occurred')
    }
  }
}

export function exportTimetableToExcel(timetable: any, filename: string = 'timetable.xlsx') {
  try {
    if (!timetable || !timetable.slots) {
      throw new Error('Invalid timetable data')
    }

    // Helper function to format time to AM/PM
    const formatTimeToAMPM = (time: string) => {
      if (!time) return ''
      const [hours, minutes] = time.split(':').map(Number)
      const period = hours >= 12 ? 'PM' : 'AM'
      const displayHours = hours % 12 || 12
      return `${displayHours}:${minutes.toString().padStart(2, '0')} ${period}`
    }

    // Days of the week
    const days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    
    // Extract unique time slots and sort them
    const timeSlots = new Set<string>()
    timetable.slots.forEach((slot: any) => {
      if (slot.startTime) {
        timeSlots.add(slot.startTime)
      }
    })
    const sortedTimeSlots = Array.from(timeSlots).sort()

    // Create grid-style timetable data
    const gridData: any[] = []
    
    // Header row
    const headerRow: any = { Time: 'Time Slot' }
    days.forEach(day => {
      headerRow[day] = day
    })
    gridData.push(headerRow)

    // Data rows for each time slot
    sortedTimeSlots.forEach(timeSlot => {
      const row: any = { Time: formatTimeToAMPM(timeSlot) }
      
      days.forEach(day => {
        const slotsForTime = timetable.slots.filter((slot: any) => 
          slot.dayOfWeek === day && slot.startTime === timeSlot
        )
        
        if (slotsForTime.length === 0) {
          row[day] = ''
        } else if (slotsForTime.length === 1) {
          const slot = slotsForTime[0]
          row[day] = `${slot.title || slot.type}\n${slot.faculty || ''}\n${slot.room ? `Room ${slot.room}` : ''}\n${slot.batchName || ''}`
        } else {
          // Multiple slots for same time
          row[day] = slotsForTime.map((slot: any) => 
            `${slot.title || slot.type} (${slot.faculty || 'N/A'})`
          ).join(' | ')
        }
      })
      
      gridData.push(row)
    })

    // Prepare detailed list data for separate sheet
    const detailedData = timetable.slots.map((slot: any, index: number) => ({
      'Sr. No.': index + 1,
      'Day of Week': slot.dayOfWeek || 'N/A',
      'Start Time': formatTimeToAMPM(slot.startTime) || 'N/A',
      'End Time': formatTimeToAMPM(slot.endTime) || 'N/A',
      'Duration': slot.startTime && slot.endTime ? 
        (() => {
          const start = new Date(`1970-01-01T${slot.startTime}:00`)
          const end = new Date(`1970-01-01T${slot.endTime}:00`)
          const diffMs = end.getTime() - start.getTime()
          const diffHours = Math.floor(diffMs / (1000 * 60 * 60))
          const diffMinutes = Math.floor((diffMs % (1000 * 60 * 60)) / (1000 * 60))
          return `${diffHours}h ${diffMinutes}m`
        })() : 'N/A',
      'Type': (slot.type || 'lecture').charAt(0).toUpperCase() + (slot.type || 'lecture').slice(1),
      'Subject/Title': slot.title || slot.abbreviation || 'N/A',
      'Abbreviation': slot.abbreviation || slot.title || 'N/A',
      'Faculty': slot.faculty || 'N/A',
      'Room': slot.room ? `Room ${slot.room}` : 'N/A',
      'Batch': slot.batchName || 'N/A',
      'Description': slot.description || '',
      'Created': timetable.createdAt ? new Date(timetable.createdAt).toLocaleDateString() : 'N/A'
    }))

    // Create workbook and worksheet
    const workbook = XLSX.utils.book_new()
    
    // Add metadata sheet
    const metadataSheet = XLSX.utils.json_to_sheet([
      { Property: 'Timetable Name', Value: timetable.name || 'Untitled Timetable' },
      { Property: 'Description', Value: timetable.description || 'No description provided' },
      { Property: 'Total Slots', Value: timetable.slots.length },
      { Property: 'Created Date', Value: timetable.createdAt ? new Date(timetable.createdAt).toLocaleDateString() : 'N/A' },
      { Property: 'Updated Date', Value: timetable.updatedAt ? new Date(timetable.updatedAt).toLocaleDateString() : 'N/A' },
      { Property: 'Export Date', Value: new Date().toLocaleDateString() },
      { Property: 'Export Time', Value: new Date().toLocaleTimeString() },
      { Property: 'Generated By', Value: 'CampusSync Export System' }
    ])
    
    // Set column widths for metadata
    metadataSheet['!cols'] = [
      { wch: 20 }, // Property
      { wch: 30 }  // Value
    ]
    
    XLSX.utils.book_append_sheet(workbook, metadataSheet, 'Info')

    // Create grid-style timetable sheet
    const gridSheet = XLSX.utils.json_to_sheet(gridData)
    
    // Set column widths for grid
    const gridCols = [
      { wch: 12 }, // Time
      { wch: 20 }, // Monday
      { wch: 20 }, // Tuesday
      { wch: 20 }, // Wednesday
      { wch: 20 }, // Thursday
      { wch: 20 }, // Friday
      { wch: 20 }, // Saturday
      { wch: 20 }  // Sunday
    ]
    gridSheet['!cols'] = gridCols

    // Style the grid sheet
    const gridRange = XLSX.utils.decode_range(gridSheet['!ref'] || 'A1')
    
    // Style header row
    for (let col = gridRange.s.c; col <= gridRange.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col })
      if (!gridSheet[cellAddress]) continue
      
      gridSheet[cellAddress].s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "366092" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: {
          top: { style: "thin", color: { rgb: "000000" } },
          bottom: { style: "thin", color: { rgb: "000000" } },
          left: { style: "thin", color: { rgb: "000000" } },
          right: { style: "thin", color: { rgb: "000000" } }
        }
      }
    }

    // Style data rows
    for (let row = 1; row <= gridRange.e.r; row++) {
      for (let col = gridRange.s.c; col <= gridRange.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
        if (!gridSheet[cellAddress]) continue
        
        gridSheet[cellAddress].s = {
          border: {
            top: { style: "thin", color: { rgb: "CCCCCC" } },
            bottom: { style: "thin", color: { rgb: "CCCCCC" } },
            left: { style: "thin", color: { rgb: "CCCCCC" } },
            right: { style: "thin", color: { rgb: "CCCCCC" } }
          },
          alignment: { 
            vertical: "top", 
            horizontal: col === 0 ? "center" : "left",
            wrapText: true 
          }
        }
      }
    }

    XLSX.utils.book_append_sheet(workbook, gridSheet, 'Weekly Timetable')

    // Main detailed list sheet
    const worksheet = XLSX.utils.json_to_sheet(detailedData)

    // Enhanced column formatting
    const cols = [
      { wch: 8 },  // Sr. No.
      { wch: 12 }, // Day of Week
      { wch: 12 }, // Start Time
      { wch: 12 }, // End Time
      { wch: 10 }, // Duration
      { wch: 15 }, // Type
      { wch: 25 }, // Subject/Title
      { wch: 15 }, // Abbreviation
      { wch: 20 }, // Faculty
      { wch: 12 }, // Room
      { wch: 15 }, // Batch
      { wch: 30 }, // Description
      { wch: 12 }  // Created
    ]
    worksheet['!cols'] = cols

    // Add header styling (if supported)
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
    
    // Style the header row
    for (let col = range.s.c; col <= range.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col })
      if (!worksheet[cellAddress]) continue
      
      worksheet[cellAddress].s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "366092" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: {
          top: { style: "thin", color: { rgb: "000000" } },
          bottom: { style: "thin", color: { rgb: "000000" } },
          left: { style: "thin", color: { rgb: "000000" } },
          right: { style: "thin", color: { rgb: "000000" } }
        }
      }
    }

    // Add row styling based on slot type
    detailedData.forEach((row: any, index: number) => {
      const rowIndex = index + 1 // Skip header
      const type = row.Type.toLowerCase()
      
      let fillColor = "FFFFFF" // Default white
      
      switch (type) {
        case 'lab':
          fillColor = "E6F7EE" // Light green
          break
        case 'break':
          fillColor = "F5F5F5" // Light gray
          break
        case 'honors':
          fillColor = "F3E6FF" // Light purple
          break
        case 'mentoring':
          fillColor = "FFF0E6" // Light orange
          break
        case 'mini-project':
          fillColor = "E6FFFF" // Light teal
          break
        default: // lecture
          fillColor = "E6F3FF" // Light blue
      }
      
      // Apply styling to the entire row
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: col })
        if (!worksheet[cellAddress]) continue
        
        worksheet[cellAddress].s = {
          fill: { fgColor: { rgb: fillColor } },
          border: {
            top: { style: "thin", color: { rgb: "CCCCCC" } },
            bottom: { style: "thin", color: { rgb: "CCCCCC" } },
            left: { style: "thin", color: { rgb: "CCCCCC" } },
            right: { style: "thin", color: { rgb: "CCCCCC" } }
          },
          alignment: { vertical: "center" }
        }
      }
    })

    // Add the detailed list worksheet
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Detailed List')

    // Create summary sheet
    const summaryData = [
      { Metric: 'Total Classes', Count: detailedData.length },
      { Metric: 'Lectures', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'lecture').length },
      { Metric: 'Labs', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'lab').length },
      { Metric: 'Breaks', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'break').length },
      { Metric: 'Honors', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'honors').length },
      { Metric: 'Mentoring', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'mentoring').length },
      { Metric: 'Mini Projects', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'mini-project').length },
      { Metric: 'Unique Faculties', Count: new Set(detailedData.map((row: any) => row.Faculty).filter((f: any) => f !== 'N/A')).size },
      { Metric: 'Unique Rooms', Count: new Set(detailedData.map((row: any) => row.Room).filter((r: any) => r !== 'N/A')).size },
      { Metric: 'Unique Batches', Count: new Set(detailedData.map((row: any) => row.Batch).filter((b: any) => b !== 'N/A')).size }
    ]
    
    const summarySheet = XLSX.utils.json_to_sheet(summaryData)
    summarySheet['!cols'] = [
      { wch: 20 }, // Metric
      { wch: 10 }  // Count
    ]
    
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')

    // Generate buffer and save with enhanced filename
    const timestamp = new Date().toISOString().split('T')[0]
    const enhancedFilename = filename.includes('.xlsx') ? filename : `${filename.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.xlsx`
    
    const excelBuffer = XLSX.write(workbook, { 
      bookType: 'xlsx', 
      type: 'array',
      cellStyles: true 
    })
    
    const blob = new Blob([excelBuffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    })
    
    saveAs(blob, enhancedFilename)
    
  } catch (error) {
    console.error('Error exporting timetable to Excel:', error)
    if (error instanceof Error) {
      throw new Error(`Failed to export timetable to Excel: ${error.message}`)
    } else {
      throw new Error('Failed to export timetable to Excel: Unknown error occurred')
    }
  }
}

export function exportCalendarToExcel(calendar: any, filename: string = 'calendar.xlsx') {
  try {
    if (!calendar || !calendar.assignments) {
      throw new Error('Invalid calendar data')
    }

    // Helper function to format date
    const formatDate = (dateString: string) => {
      if (!dateString) return 'N/A'
      const date = new Date(dateString)
      return date.toLocaleDateString('en-US', { 
        weekday: 'short', 
        year: 'numeric', 
        month: 'short', 
        day: 'numeric' 
      })
    }

    // Create monthly calendar grid
    const createCalendarGrid = () => {
      // Group assignments by month
      const assignmentsByMonth: { [key: string]: any[] } = {}
      calendar.assignments.forEach((assignment: any) => {
        if (assignment.date) {
          const date = new Date(assignment.date)
          const monthKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
          if (!assignmentsByMonth[monthKey]) {
            assignmentsByMonth[monthKey] = []
          }
          assignmentsByMonth[monthKey].push(assignment)
        }
      })

      const gridData: any[] = []
      
      Object.keys(assignmentsByMonth).sort().forEach(monthKey => {
        const [year, month] = monthKey.split('-')
        const monthName = new Date(parseInt(year), parseInt(month) - 1, 1).toLocaleDateString('en-US', { 
          year: 'numeric', 
          month: 'long' 
        })
        
        // Month header
        gridData.push({
          'Week': `=== ${monthName} ===`,
          'Sunday': '',
          'Monday': '',
          'Tuesday': '',
          'Wednesday': '',
          'Thursday': '',
          'Friday': '',
          'Saturday': ''
        })
        
        // Get first day of month and number of days
        const firstDay = new Date(parseInt(year), parseInt(month) - 1, 1)
        const lastDay = new Date(parseInt(year), parseInt(month), 0)
        const startDayOfWeek = firstDay.getDay() // 0 = Sunday
        const daysInMonth = lastDay.getDate()
        
        // Calendar grid for this month
        let currentDate = 1
        let weekNumber = 1
        
        while (currentDate <= daysInMonth) {
          const weekRow: any = {
            'Week': `Week ${weekNumber}`,
            'Sunday': '',
            'Monday': '',
            'Tuesday': '',
            'Wednesday': '',
            'Thursday': '',
            'Friday': '',
            'Saturday': ''
          }
          
          const dayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']
          
          for (let dayOfWeek = 0; dayOfWeek < 7; dayOfWeek++) {
            if ((weekNumber === 1 && dayOfWeek < startDayOfWeek) || currentDate > daysInMonth) {
              // Empty cell for days outside the month
              continue
            }
            
            const dateStr = `${year}-${String(parseInt(month)).padStart(2, '0')}-${String(currentDate).padStart(2, '0')}`
            const assignmentsForDay = assignmentsByMonth[monthKey].filter((a: any) => {
              const assignmentDate = new Date(a.date).toISOString().split('T')[0]
              return assignmentDate === dateStr
            })
            
            let cellContent = `${currentDate}`
            if (assignmentsForDay.length > 0) {
              cellContent += '\n' + assignmentsForDay.map((a: any) => 
                `• ${a.title || 'Assignment'} (${a.type || 'N/A'})`
              ).join('\n')
            }
            
            weekRow[dayNames[dayOfWeek]] = cellContent
            currentDate++
          }
          
          gridData.push(weekRow)
          weekNumber++
        }
        
        // Add empty row between months
        gridData.push({
          'Week': '',
          'Sunday': '',
          'Monday': '',
          'Tuesday': '',
          'Wednesday': '',
          'Thursday': '',
          'Friday': '',
          'Saturday': ''
        })
      })
      
      return gridData
    }

    const calendarGrid = createCalendarGrid()

    // Prepare detailed list data
    const detailedData = calendar.assignments.map((assignment: any, index: number) => ({
      'Sr. No.': index + 1,
      'Date': formatDate(assignment.date),
      'Day': assignment.date ? new Date(assignment.date).toLocaleDateString('en-US', { weekday: 'long' }) : 'N/A',
      'Title': assignment.title || 'Untitled Assignment',
      'Type': (assignment.type || 'assignment').charAt(0).toUpperCase() + (assignment.type || 'assignment').slice(1),
      'Subject': assignment.subject || 'N/A',
      'Faculty': assignment.faculty || 'N/A',
      'Description': assignment.description || 'No description provided',
      'Due Date': assignment.dueDate ? formatDate(assignment.dueDate) : 'N/A',
      'Priority': assignment.priority || 'Normal',
      'Status': assignment.status || 'Pending',
      'Created': assignment.createdAt ? formatDate(assignment.createdAt) : 'N/A'
    }))

    // Create workbook
    const workbook = XLSX.utils.book_new()
    
    // Add metadata sheet
    const metadataSheet = XLSX.utils.json_to_sheet([
      { Property: 'Calendar Name', Value: calendar.name || 'Untitled Calendar' },
      { Property: 'Description', Value: calendar.description || 'No description provided' },
      { Property: 'Total Assignments', Value: calendar.assignments.length },
      { Property: 'Date Range', Value: calendar.assignments.length > 0 ? 
        (() => {
          const dates = calendar.assignments.map((a: any) => new Date(a.date).getTime()).filter((time: number) => !isNaN(time))
          if (dates.length === 0) return 'N/A'
          const minDate = new Date(Math.min(...dates)).toLocaleDateString()
          const maxDate = new Date(Math.max(...dates)).toLocaleDateString()
          return `${minDate} to ${maxDate}`
        })() : 'N/A' },
      { Property: 'Created Date', Value: calendar.createdAt ? formatDate(calendar.createdAt) : 'N/A' },
      { Property: 'Updated Date', Value: calendar.updatedAt ? formatDate(calendar.updatedAt) : 'N/A' },
      { Property: 'Export Date', Value: new Date().toLocaleDateString() },
      { Property: 'Export Time', Value: new Date().toLocaleTimeString() },
      { Property: 'Generated By', Value: 'CampusSync Export System' }
    ])
    
    metadataSheet['!cols'] = [
      { wch: 20 }, // Property
      { wch: 35 }  // Value
    ]
    
    XLSX.utils.book_append_sheet(workbook, metadataSheet, 'Info')

    // Create calendar grid sheet
    const calendarSheet = XLSX.utils.json_to_sheet(calendarGrid)
    
    // Set column widths for calendar grid
    const calendarCols = [
      { wch: 12 }, // Week
      { wch: 18 }, // Sunday
      { wch: 18 }, // Monday
      { wch: 18 }, // Tuesday
      { wch: 18 }, // Wednesday
      { wch: 18 }, // Thursday
      { wch: 18 }, // Friday
      { wch: 18 }  // Saturday
    ]
    calendarSheet['!cols'] = calendarCols

    // Style the calendar sheet
    const calendarRange = XLSX.utils.decode_range(calendarSheet['!ref'] || 'A1')
    
    // Style all cells with borders and text wrap
    for (let row = 0; row <= calendarRange.e.r; row++) {
      for (let col = calendarRange.s.c; col <= calendarRange.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: row, c: col })
        if (!calendarSheet[cellAddress]) continue
        
        const cellValue = calendarSheet[cellAddress].v || ''
        const isMonthHeader = typeof cellValue === 'string' && cellValue.includes('===')
        
        calendarSheet[cellAddress].s = {
          border: {
            top: { style: "thin", color: { rgb: "CCCCCC" } },
            bottom: { style: "thin", color: { rgb: "CCCCCC" } },
            left: { style: "thin", color: { rgb: "CCCCCC" } },
            right: { style: "thin", color: { rgb: "CCCCCC" } }
          },
          alignment: { 
            vertical: "top", 
            horizontal: isMonthHeader ? "center" : "left",
            wrapText: true 
          },
          font: isMonthHeader ? { bold: true, size: 12 } : { size: 9 },
          fill: isMonthHeader ? { fgColor: { rgb: "366092" } } : { fgColor: { rgb: "FFFFFF" } }
        }
      }
    }

    XLSX.utils.book_append_sheet(workbook, calendarSheet, 'Monthly Calendar')

    // Main detailed list sheet
    const worksheet = XLSX.utils.json_to_sheet(detailedData)

    // Enhanced column formatting
    const cols = [
      { wch: 8 },  // Sr. No.
      { wch: 15 }, // Date
      { wch: 12 }, // Day
      { wch: 25 }, // Title
      { wch: 15 }, // Type
      { wch: 20 }, // Subject
      { wch: 20 }, // Faculty
      { wch: 35 }, // Description
      { wch: 15 }, // Due Date
      { wch: 12 }, // Priority
      { wch: 12 }, // Status
      { wch: 12 }  // Created
    ]
    worksheet['!cols'] = cols

    // Add header styling
    const range = XLSX.utils.decode_range(worksheet['!ref'] || 'A1')
    
    // Style the header row
    for (let col = range.s.c; col <= range.e.c; col++) {
      const cellAddress = XLSX.utils.encode_cell({ r: 0, c: col })
      if (!worksheet[cellAddress]) continue
      
      worksheet[cellAddress].s = {
        font: { bold: true, color: { rgb: "FFFFFF" } },
        fill: { fgColor: { rgb: "366092" } },
        alignment: { horizontal: "center", vertical: "center" },
        border: {
          top: { style: "thin", color: { rgb: "000000" } },
          bottom: { style: "thin", color: { rgb: "000000" } },
          left: { style: "thin", color: { rgb: "000000" } },
          right: { style: "thin", color: { rgb: "000000" } }
        }
      }
    }

    // Add row styling based on assignment type and priority
    detailedData.forEach((row: any, index: number) => {
      const rowIndex = index + 1 // Skip header
      const type = row.Type.toLowerCase()
      const priority = row.Priority.toLowerCase()
      
      let fillColor = "FFFFFF" // Default white
      
      // Color based on type
      switch (type) {
        case 'exam':
          fillColor = "FFE6E6" // Light red
          break
        case 'assignment':
          fillColor = "E6F3FF" // Light blue
          break
        case 'project':
          fillColor = "E6F7EE" // Light green
          break
        case 'quiz':
          fillColor = "FFF5E6" // Light orange
          break
        case 'event':
          fillColor = "F3E6FF" // Light purple
          break
        default:
          fillColor = "F5F5F5" // Light gray
      }
      
      // Adjust for priority
      if (priority === 'high') {
        // Make high priority items slightly more intense
        switch (type) {
          case 'exam':
            fillColor = "FFD6D6"
            break
          case 'assignment':
            fillColor = "D6E9FF"
            break
          case 'project':
            fillColor = "D6F0DD"
            break
          default:
            fillColor = "FFE6E6"
        }
      }
      
      // Apply styling to the entire row
      for (let col = range.s.c; col <= range.e.c; col++) {
        const cellAddress = XLSX.utils.encode_cell({ r: rowIndex, c: col })
        if (!worksheet[cellAddress]) continue
        
        worksheet[cellAddress].s = {
          fill: { fgColor: { rgb: fillColor } },
          border: {
            top: { style: "thin", color: { rgb: "CCCCCC" } },
            bottom: { style: "thin", color: { rgb: "CCCCCC" } },
            left: { style: "thin", color: { rgb: "CCCCCC" } },
            right: { style: "thin", color: { rgb: "CCCCCC" } }
          },
          alignment: { vertical: "center" }
        }
      }
    })

    // Add the main worksheet
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Assignments List')

    // Create summary sheet
    const summaryData = [
      { Metric: 'Total Assignments', Count: detailedData.length },
      { Metric: 'Exams', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'exam').length },
      { Metric: 'Assignments', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'assignment').length },
      { Metric: 'Projects', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'project').length },
      { Metric: 'Quizzes', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'quiz').length },
      { Metric: 'Events', Count: detailedData.filter((row: any) => row.Type.toLowerCase() === 'event').length },
      { Metric: 'High Priority', Count: detailedData.filter((row: any) => row.Priority.toLowerCase() === 'high').length },
      { Metric: 'Medium Priority', Count: detailedData.filter((row: any) => row.Priority.toLowerCase() === 'medium').length },
      { Metric: 'Low Priority', Count: detailedData.filter((row: any) => row.Priority.toLowerCase() === 'low').length },
      { Metric: 'Unique Subjects', Count: new Set(detailedData.map((row: any) => row.Subject).filter((s: any) => s !== 'N/A')).size },
      { Metric: 'Unique Faculties', Count: new Set(detailedData.map((row: any) => row.Faculty).filter((f: any) => f !== 'N/A')).size }
    ]
    
    const summarySheet = XLSX.utils.json_to_sheet(summaryData)
    summarySheet['!cols'] = [
      { wch: 20 }, // Metric
      { wch: 10 }  // Count
    ]
    
    XLSX.utils.book_append_sheet(workbook, summarySheet, 'Summary')

    // Generate buffer and save with enhanced filename
    const timestamp = new Date().toISOString().split('T')[0]
    const enhancedFilename = filename.includes('.xlsx') ? filename : `${filename.replace(/[^a-zA-Z0-9]/g, '_')}_${timestamp}.xlsx`
    
    const excelBuffer = XLSX.write(workbook, { 
      bookType: 'xlsx', 
      type: 'array',
      cellStyles: true 
    })
    
    const blob = new Blob([excelBuffer], { 
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' 
    })
    
    saveAs(blob, enhancedFilename)
    
  } catch (error) {
    console.error('Error exporting calendar to Excel:', error)
    if (error instanceof Error) {
      throw new Error(`Failed to export calendar to Excel: ${error.message}`)
    } else {
      throw new Error('Failed to export calendar to Excel: Unknown error occurred')
    }
  }
}