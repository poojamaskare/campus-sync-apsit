import jsPDF from 'jspdf'
import html2canvas from 'html2canvas'
import * as XLSX from 'xlsx'
import { saveAs } from 'file-saver'

// Utility functions for exporting timetables and calendars

export async function exportTimetableToPDF(elementOrId: string | HTMLElement, filename: string = 'timetable.pdf') {
  try {
    let element: HTMLElement | null = null
    
    if (typeof elementOrId === 'string') {
      element = document.getElementById(elementOrId)
      if (!element) {
        throw new Error('Timetable element not found')
      }
    } else {
      element = elementOrId
      if (!element) {
        throw new Error('Timetable element not provided')
      }
    }

    // Clone the element to avoid modifying the original
    const clonedElement = element.cloneNode(true) as HTMLElement
    
    // Convert modern CSS colors to compatible formats
    const convertColorsInElement = (el: HTMLElement) => {
      const walker = document.createTreeWalker(
        el,
        NodeFilter.SHOW_ELEMENT,
        null
      )
      
      const elements: HTMLElement[] = [el]
      let node: Node | null
      while (node = walker.nextNode()) {
        elements.push(node as HTMLElement)
      }
      
      elements.forEach((element) => {
        const computedStyle = window.getComputedStyle(element)
        const elementStyle = (element as HTMLElement).style
        
        // Convert problematic color properties
        const colorProperties = [
          'color', 'backgroundColor', 'borderColor', 'borderTopColor',
          'borderRightColor', 'borderBottomColor', 'borderLeftColor',
          'borderLeftStyle', 'borderRightStyle', 'borderTopStyle', 'borderBottomStyle',
          'boxShadow', 'textShadow', 'outlineColor', 'fill', 'stroke'
        ]
        
        colorProperties.forEach(prop => {
          const value = computedStyle.getPropertyValue(prop)
          if (value && (
            value.includes('oklch') || 
            value.includes('oklab') || 
            value.includes('lch') || 
            value.includes('lab') ||
            value.includes('color(') ||
            value.includes('color-mix(') ||
            value.includes('light-dark(')
          )) {
            // Convert to a simple fallback color based on property type
            if (prop === 'backgroundColor') {
              elementStyle.setProperty(prop, '#ffffff', 'important')
            } else if (prop === 'color') {
              elementStyle.setProperty(prop, '#000000', 'important')
            } else if (prop.includes('border') || prop === 'outlineColor') {
              elementStyle.setProperty(prop, '#cccccc', 'important')
            } else if (prop === 'boxShadow' || prop === 'textShadow') {
              elementStyle.setProperty(prop, 'none', 'important')
            } else {
              elementStyle.setProperty(prop, '#000000', 'important')
            }
          }
        })
        
        // Also check and replace any CSS custom properties (CSS variables)
        const allStyles = element.getAttribute('style')
        if (allStyles) {
          let newStyles = allStyles
          // Replace CSS color functions in inline styles
          newStyles = newStyles.replace(/oklch\([^)]*\)/gi, '#000000')
          newStyles = newStyles.replace(/oklab\([^)]*\)/gi, '#000000')
          newStyles = newStyles.replace(/lch\([^)]*\)/gi, '#000000')
          newStyles = newStyles.replace(/lab\([^)]*\)/gi, '#000000')
          newStyles = newStyles.replace(/color\([^)]*\)/gi, '#000000')
          newStyles = newStyles.replace(/color-mix\([^)]*\)/gi, '#000000')
          newStyles = newStyles.replace(/light-dark\([^)]*\)/gi, '#000000')
          
          if (newStyles !== allStyles) {
            element.setAttribute('style', newStyles)
          }
        }
      })
    }
    
    // Apply color conversion
    convertColorsInElement(clonedElement)
    
    // Temporarily add to DOM for rendering
    clonedElement.style.position = 'absolute'
    clonedElement.style.top = '-9999px'
    document.body.appendChild(clonedElement)

    try {
      // Create canvas from the cloned element with enhanced options
      const canvas = await html2canvas(clonedElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        ignoreElements: (element) => {
          // Skip elements that might cause issues
          return element.tagName === 'SCRIPT' || element.tagName === 'STYLE'
        },
        onclone: (clonedDoc) => {
          // Additional cleanup in cloned document
          const style = clonedDoc.createElement('style')
          style.textContent = `
            * {
              color: black !important;
              background-color: white !important;
              border-color: #cccccc !important;
            }
            .text-primary { color: #0066cc !important; }
            .bg-primary { background-color: #0066cc !important; }
            .border-primary { border-color: #0066cc !important; }
          `
          clonedDoc.head.appendChild(style)
        }
      })

      // Create PDF
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('l', 'mm', 'a4') // landscape orientation
      
      const imgWidth = 297 // A4 landscape width in mm
      const pageHeight = 210 // A4 landscape height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      let heightLeft = imgHeight

      let position = 0

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      // Add additional pages if needed
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      // Save the PDF
      pdf.save(filename)
    } finally {
      // Clean up cloned element
      document.body.removeChild(clonedElement)
    }
  } catch (error) {
    console.error('Error exporting timetable to PDF:', error)
    // Provide more specific error information
    if (error instanceof Error) {
      throw new Error(`Failed to export timetable to PDF: ${error.message}`)
    } else {
      throw new Error('Failed to export timetable to PDF: Unknown error occurred')
    }
  }
}

export const exportTimetableToExcel = (timetableData: any, timetableName: string) => {
  try {
    // Prepare data for Excel
    const excelData: any[] = []
    
    // Add header
    excelData.push(['Time', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
    
    // Group slots by time
    const timeSlots = new Map<string, any[]>()
    
    timetableData.slots?.forEach((slot: any) => {
      const timeKey = `${slot.startTime} - ${slot.endTime}`
      if (!timeSlots.has(timeKey)) {
        timeSlots.set(timeKey, new Array(7).fill(''))
      }
      
      const dayIndex = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
        .indexOf(slot.dayOfWeek)
      
      if (dayIndex !== -1) {
        const slotInfo = `${slot.title || slot.type}${slot.faculty ? `\n${slot.faculty}` : ''}${slot.room ? `\nRoom: ${slot.room}` : ''}${slot.batchName ? `\n${slot.batchName}` : ''}`
        timeSlots.get(timeKey)![dayIndex] = slotInfo
      }
    })
    
    // Sort time slots
    const sortedTimes = Array.from(timeSlots.keys()).sort((a, b) => {
      const timeA = a.split(' - ')[0]
      const timeB = b.split(' - ')[0]
      return timeA.localeCompare(timeB)
    })
    
    // Add data rows
    sortedTimes.forEach(time => {
      const row = [time, ...timeSlots.get(time)!]
      excelData.push(row)
    })
    
    // Create workbook and worksheet
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(excelData)
    
    // Set column widths
    const colWidths = [
      { wch: 15 }, // Time
      { wch: 20 }, // Monday
      { wch: 20 }, // Tuesday
      { wch: 20 }, // Wednesday
      { wch: 20 }, // Thursday
      { wch: 20 }, // Friday
      { wch: 20 }, // Saturday
      { wch: 20 }, // Sunday
    ]
    ws['!cols'] = colWidths
    
    // Add worksheet to workbook
    XLSX.utils.book_append_sheet(wb, ws, 'Timetable')
    
    // Save the file
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    saveAs(data, `${timetableName}_timetable.xlsx`)
  } catch (error) {
    console.error('Error exporting to Excel:', error)
    throw new Error('Failed to export timetable to Excel')
  }
}

export async function exportCalendarToPDF(elementOrId: string | HTMLElement, filename: string = 'calendar.pdf') {
  try {
    let element: HTMLElement | null = null
    
    if (typeof elementOrId === 'string') {
      element = document.getElementById(elementOrId)
      if (!element) {
        throw new Error('Calendar element not found')
      }
    } else {
      element = elementOrId
      if (!element) {
        throw new Error('Calendar element not provided')
      }
    }

    // Clone the element to avoid modifying the original
    const clonedElement = element.cloneNode(true) as HTMLElement
    
    // Convert modern CSS colors to compatible formats
    const convertColorsInElement = (el: HTMLElement) => {
      const walker = document.createTreeWalker(
        el,
        NodeFilter.SHOW_ELEMENT,
        null
      )
      
      const elements: HTMLElement[] = [el]
      let node: Node | null
      while (node = walker.nextNode()) {
        elements.push(node as HTMLElement)
      }
      
      elements.forEach((element) => {
        const computedStyle = window.getComputedStyle(element)
        const elementStyle = (element as HTMLElement).style
        
        // Convert problematic color properties
        const colorProperties = [
          'color', 'backgroundColor', 'borderColor', 'borderTopColor',
          'borderRightColor', 'borderBottomColor', 'borderLeftColor'
        ]
        
        colorProperties.forEach(prop => {
          const value = computedStyle.getPropertyValue(prop)
          if (value && (value.includes('oklch') || value.includes('oklab') || value.includes('lch') || value.includes('lab'))) {
            // Convert to a simple fallback color
            if (prop === 'backgroundColor') {
              elementStyle.setProperty(prop, '#ffffff', 'important')
            } else if (prop === 'color') {
              elementStyle.setProperty(prop, '#000000', 'important')
            } else {
              elementStyle.setProperty(prop, '#cccccc', 'important')
            }
          }
        })
      })
    }
    
    // Apply color conversion
    convertColorsInElement(clonedElement)
    
    // Temporarily add to DOM for rendering
    clonedElement.style.position = 'absolute'
    clonedElement.style.top = '-9999px'
    document.body.appendChild(clonedElement)

    try {
      // Create canvas from the cloned element with enhanced options
      const canvas = await html2canvas(clonedElement, {
        scale: 2,
        useCORS: true,
        allowTaint: true,
        backgroundColor: '#ffffff',
        ignoreElements: (element) => {
          // Skip elements that might cause issues
          return element.tagName === 'SCRIPT' || element.tagName === 'STYLE'
        },
        onclone: (clonedDoc) => {
          // Additional cleanup in cloned document
          const style = clonedDoc.createElement('style')
          style.textContent = `
            * {
              color: black !important;
              background-color: white !important;
              border-color: #cccccc !important;
            }
            .text-primary { color: #0066cc !important; }
            .bg-primary { background-color: #0066cc !important; }
            .border-primary { border-color: #0066cc !important; }
          `
          clonedDoc.head.appendChild(style)
        }
      })

      // Create PDF
      const imgData = canvas.toDataURL('image/png')
      const pdf = new jsPDF('p', 'mm', 'a4') // portrait orientation for calendar
      
      const imgWidth = 210 // A4 portrait width in mm
      const pageHeight = 297 // A4 portrait height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width
      let heightLeft = imgHeight

      let position = 0

      // Add first page
      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
      heightLeft -= pageHeight

      // Add additional pages if needed
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight
        pdf.addPage()
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight)
        heightLeft -= pageHeight
      }

      // Save the PDF
      pdf.save(filename)
    } finally {
      // Clean up cloned element
      document.body.removeChild(clonedElement)
    }
  } catch (error) {
    console.error('Error exporting calendar to PDF:', error)
    // Provide more specific error information
    if (error instanceof Error) {
      throw new Error(`Failed to export calendar to PDF: ${error.message}`)
    } else {
      throw new Error('Failed to export calendar to PDF: Unknown error occurred')
    }
  }
}

export const exportCalendarToExcel = (calendarData: any, calendarName: string) => {
  try {
    const excelData: any[] = []
    
    // Add header
    excelData.push(['Date', 'Time', 'Event Title', 'Description', 'Type'])
    
    // Add calendar events
    calendarData.events?.forEach((event: any) => {
      const eventRow = [
        event.date || '',
        event.time || '',
        event.title || '',
        event.description || '',
        event.type || ''
      ]
      excelData.push(eventRow)
    })
    
    // Create workbook and worksheet
    const wb = XLSX.utils.book_new()
    const ws = XLSX.utils.aoa_to_sheet(excelData)
    
    // Set column widths
    const colWidths = [
      { wch: 12 }, // Date
      { wch: 10 }, // Time
      { wch: 30 }, // Event Title
      { wch: 50 }, // Description
      { wch: 15 }, // Type
    ]
    ws['!cols'] = colWidths
    
    XLSX.utils.book_append_sheet(wb, ws, 'Calendar')
    
    const excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' })
    const data = new Blob([excelBuffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' })
    saveAs(data, `${calendarName}_calendar.xlsx`)
  } catch (error) {
    console.error('Error exporting calendar to Excel:', error)
    throw new Error('Failed to export calendar to Excel')
  }
}