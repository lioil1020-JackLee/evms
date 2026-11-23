export function formatToTaiwanTime(utcDate: number | null) {
  if (utcDate) {
      const taiwanDate = new Date((utcDate + 28800) * 1000);
      return new Intl.DateTimeFormat('zh-TW', {
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit'
      }).format(taiwanDate);
  } else {
    return '....';
  }

 };
