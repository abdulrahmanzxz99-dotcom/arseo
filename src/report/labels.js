const labels = {
  ar: {
    pageReport: 'تقرير تدقيق الصفحة', siteReport: 'تقرير تدقيق الموقع',
    score: 'الدرجة', grade: 'التقدير', average: 'متوسط الدرجات',
    pages: 'الصفحات', findings: 'نتائج تدقيق الموقع', noFindings: 'لم تُرصد نتائج على مستوى الموقع.',
    pass: 'ناجح', warn: 'تحذير', fail: 'إخفاق', error: 'خطأ', warning: 'تحذير',
    unscored: 'تعذّر تقييم الصفحة', http: 'حالة HTTP'
  },
  en: {
    pageReport: 'Page audit report', siteReport: 'Site audit report',
    score: 'Score', grade: 'Grade', average: 'Average score',
    pages: 'Pages', findings: 'Site findings', noFindings: 'No site-wide findings.',
    pass: 'Pass', warn: 'Warning', fail: 'Fail', error: 'Error', warning: 'Warning',
    unscored: 'Page could not be scored', http: 'HTTP status'
  }
};

export const statuses = ['fail', 'warn', 'pass'];

export function labelsFor(lang) {
  return lang === 'en' ? labels.en : labels.ar;
}
