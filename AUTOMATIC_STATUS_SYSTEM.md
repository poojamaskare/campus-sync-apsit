# Automatic Faculty Status System

## Overview
The faculty status system now automatically determines the status based on current activities and schedule, while allowing manual control for offline status.

## Status Types

### 🟢 Online (Automatic)
- **When**: Faculty is not conducting any lecture and has no ongoing meetings
- **How**: Automatically determined by checking:
  - No ongoing meetings that the faculty has accepted
  - No current lecture sessions in their timetable
- **Display**: "Online (Auto)" badge with green indicator

### 🟡 Busy (Automatic)  
- **When**: Faculty is currently engaged in activities
- **Conditions**:
  - Conducting a lecture (based on timetable schedule)
  - In an ongoing meeting that they have accepted
- **How**: System checks:
  - Current time against timetable sessions assigned to the faculty
  - Ongoing meetings where faculty is an attendee with "accepted" status
- **Display**: "Busy (Auto)" badge with yellow indicator

### ⚪ Offline (Manual)
- **When**: Faculty manually sets status as offline (e.g., on leave)
- **How**: Faculty can manually set this in their profile
- **Control**: Only faculty can set/unset this status
- **Display**: "Offline (Manual)" badge with gray indicator

## How It Works

### Automatic Status Calculation
The system uses the `useAutomaticStatus` hook that:

1. **Checks Ongoing Meetings**: Queries `/api/meetings/ongoing` for meetings the faculty has accepted
2. **Checks Timetable**: Queries `/api/timetables` for current lecture sessions
3. **Updates Every Minute**: Automatically recalculates status every 60 seconds
4. **Real-time Updates**: Status changes immediately when activities start/end

### Manual Override
- Faculty can only manually set "Offline" status
- When set to offline, automatic calculations are ignored
- Faculty can return to automatic mode at any time
- System remembers the manual offline preference

### Status Priority
1. **Manual Offline**: Highest priority - overrides all automatic calculations
2. **Automatic Busy**: When in meetings or lectures
3. **Automatic Online**: Default when free

## User Interface

### Profile Page
- Shows current status with clear indication of automatic vs manual
- "Go Offline" button when in automatic mode
- "Return to Automatic Status" button when manually offline
- Explanation text about automatic status determination
- Blue info box explaining automatic behavior

### Navigation Sidebar
- Status indicator dot next to user avatar
- Colors: Green (online), Yellow (busy), Gray (offline)
- Updates in real-time based on current status

## Technical Implementation

### Files Created/Modified
- `/hooks/use-automatic-status.ts` - Core automatic status logic
- `/app/profile/page-client.tsx` - Updated UI for status management
- `/components/navigation.tsx` - Updated status indicators
- `/app/api/auth/profile/route.ts` - API support for status updates

### API Endpoints Used
- `GET /api/meetings/ongoing` - Check for ongoing meetings
- `GET /api/timetables` - Check for current lectures
- `PUT /api/auth/profile` - Update manual status preferences

### Database Fields
- `status`: Current user status ('online', 'busy', 'offline')
- `isManualOffline`: Boolean flag for manual offline mode

## Benefits

1. **Automatic Management**: No need for faculty to manually update status
2. **Accurate Information**: Status reflects actual availability
3. **Meeting Integration**: Considers accepted meeting invitations
4. **Schedule Awareness**: Knows when faculty are teaching
5. **Manual Control**: Still allows manual offline for leave/breaks
6. **Real-time Updates**: Status changes immediately with schedule changes

## Future Enhancements

- Integration with calendar events
- Break time detection
- Custom availability rules
- Department-wide status visibility
- Status history tracking