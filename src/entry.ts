const mode = new URLSearchParams(location.search)
if (mode.has('village')) void import('./village.ts')
else if (mode.has('manor')) void import('./manor.ts')
else if (mode.has('defence') || mode.has('fort-life')) void import('./trial.ts')
else if (mode.has('sandbox')) void import('./main.ts')
else if (mode.get('camp') === 'study') void import('./camp-study.ts')
else if (mode.has('camp')) {
  document.title = 'Canvas camp · Bell & Bailey'
  void import('./camp.ts')
} else void import('./manor.ts')
