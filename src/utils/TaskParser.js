import { format, addDays, startOfToday, parse } from 'date-fns';

/**
 * Enhanced AI extraction logic to handle various Korean notice formats.
 */
export const parseNotice = (text) => {
  const tasks = [];
  const lines = text.split('\n');
  
  // Advanced Date Patterns
  const datePatterns = [
    { regex: /(\d{1,2})월\s*(\d{1,2})일/, handler: (m) => new Date(new Date().getFullYear(), parseInt(m[1]) - 1, parseInt(m[2])) },
    { regex: /(\d{1,2})[\/\.]\s*(\d{1,2})/, handler: (m) => new Date(new Date().getFullYear(), parseInt(m[1]) - 1, parseInt(m[2])) },
    { regex: /오늘/, handler: () => startOfToday() },
    { regex: /내일/, handler: () => addDays(startOfToday(), 1) },
    { regex: /모레/, handler: () => addDays(startOfToday(), 2) },
    { regex: /이번주\s*(월|화|수|목|금|토|일)/, handler: (m) => getNextDay(m[1], 0) },
    { regex: /다음주\s*(월|화|수|목|금|토|일)/, handler: (m) => getNextDay(m[1], 7) }
  ];

  function getNextDay(dayName, offset) {
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    const targetDay = days.indexOf(dayName);
    if (targetDay === -1) return new Date();
    const now = new Date();
    let diff = targetDay - now.getDay() + offset;
    if (diff < 0) diff += 7;
    return addDays(now, diff);
  }

  const taskKeywords = [
    '과제', '시험', '퀴즈', '제출', '발표', '공지', '모임', '프로젝트', '팀플', 
    '마감', '까지', '예정', '기한', '제출물', '레포트', 'homework', 'exam', 'quiz',
    '중간고사', '기말고사', '평가', '업로드'
  ];

  lines.forEach(line => {
    const trimmed = line.trim();
    if (!trimmed || trimmed.length < 2) return;

    let foundDate = null;
    for (const pattern of datePatterns) {
      const match = trimmed.match(pattern.regex);
      if (match) {
        try {
          foundDate = pattern.handler(match);
          const now = new Date();
          if (foundDate && !isNaN(foundDate.getTime())) {
            if (foundDate < addDays(now, -30)) foundDate.setFullYear(now.getFullYear() + 1);
          }
        } catch (e) {
          foundDate = null;
        }
        break;
      }
    }

    const hasKeyword = taskKeywords.some(keyword => trimmed.includes(keyword));
    const isDateValid = foundDate && !isNaN(foundDate.getTime());

    if (hasKeyword || (isDateValid && trimmed.length > 5)) {
      tasks.push({
        id: Math.random().toString(36).substr(2, 9),
        title: trimmed.length > 40 ? trimmed.substring(0, 40) + '...' : trimmed,
        date: isDateValid ? format(foundDate, 'yyyy-MM-dd') : format(startOfToday(), 'yyyy-MM-dd'),
        completed: false,
        raw: trimmed
      });
    }
  });

  return tasks;
};
