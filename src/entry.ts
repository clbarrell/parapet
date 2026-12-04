const mode = new URLSearchParams(location.search)
if (mode.has('defence') || mode.has('fort-life')) void import('./trial.ts')
else if (mode.has('sandbox')) void import('./main.ts')
else void import('./camp.ts')
