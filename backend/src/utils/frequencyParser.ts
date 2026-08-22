export interface ParsedReminderSchedule {
  times: Date[];
  description: string;
}

/**
 * Parses human-readable prescription frequency and duration into concrete reminder timestamps.
 * Examples:
 * - "twice daily for 5 days"
 * - "once daily for 7 days"
 * - "three times a day for 3 days"
 * - "every 8 hours for 5 days"
 * - "every morning for 14 days"
 */
export function parsePrescriptionSchedule(
  frequency: string,
  durationText?: string,
  startDate: Date = new Date()
): ParsedReminderSchedule {
  const freqLower = frequency.toLowerCase();
  const durLower = (durationText || frequency).toLowerCase();

  // Extract duration days
  let durationDays = 5; // Default 5 days
  const daysMatch = durLower.match(/(\d+)\s*(day|days|d)/);
  const weeksMatch = durLower.match(/(\d+)\s*(week|weeks|w)/);
  const monthsMatch = durLower.match(/(\d+)\s*(month|months|m)/);

  if (daysMatch) {
    durationDays = parseInt(daysMatch[1], 10);
  } else if (weeksMatch) {
    durationDays = parseInt(weeksMatch[1], 10) * 7;
  } else if (monthsMatch) {
    durationDays = parseInt(monthsMatch[1], 10) * 30;
  }

  // Bound duration days to a reasonable safety limit (e.g. max 90 days)
  durationDays = Math.min(Math.max(durationDays, 1), 90);

  // Determine hours of the day (in local 24-hr format)
  let dailyHours: number[] = [9]; // Default once daily at 9:00 AM

  if (freqLower.includes('twice') || freqLower.includes('2 times') || freqLower.includes('two times') || freqLower.includes('every 12 hour')) {
    dailyHours = [9, 21]; // 9 AM, 9 PM
  } else if (freqLower.includes('thrice') || freqLower.includes('three times') || freqLower.includes('3 times') || freqLower.includes('every 8 hour')) {
    dailyHours = [8, 14, 20]; // 8 AM, 2 PM, 8 PM
  } else if (freqLower.includes('four times') || freqLower.includes('4 times') || freqLower.includes('every 6 hour')) {
    dailyHours = [8, 12, 16, 20];
  } else if (freqLower.includes('night') || freqLower.includes('bedtime') || freqLower.includes('evening')) {
    dailyHours = [21]; // 9 PM
  } else if (freqLower.includes('morning')) {
    dailyHours = [8]; // 8 AM
  }

  const times: Date[] = [];
  const start = new Date(startDate);
  // Start schedule from today or tomorrow
  start.setHours(0, 0, 0, 0);

  for (let day = 0; day < durationDays; day++) {
    for (const hour of dailyHours) {
      const scheduledTime = new Date(start);
      scheduledTime.setDate(scheduledTime.getDate() + day);
      scheduledTime.setHours(hour, 0, 0, 0);

      // Only schedule if it's in the future (or within the current day)
      if (scheduledTime.getTime() > startDate.getTime() - 60 * 60 * 1000) {
        times.push(scheduledTime);
      }
    }
  }

  return {
    times,
    description: `${dailyHours.length} dose(s) daily at ${dailyHours.map((h) => `${h}:00`).join(', ')} for ${durationDays} day(s) (${times.length} total reminders)`,
  };
}
