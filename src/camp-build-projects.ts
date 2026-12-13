export const buildCategories = {
  camp:{label:'Camp',icon:'house',projects:['cottage','rough','hall','yard','stores']},
  timber:{label:'Timber',icon:'fence',projects:['fence','palisade','gate','lookout','hold']},
  military:{label:'Military',icon:'people',projects:['guard-tent','garrison','barracks','range','stable']},
  stone:{label:'Stone',icon:'stone',projects:['mason','stonewall','stonegate','tower','shell','ready']},
} as const

export type BuildCategory = keyof typeof buildCategories
export type BuildProject = (typeof buildCategories)[BuildCategory]['projects'][number]
