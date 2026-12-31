export type Assignment = {
  role: 'Magistrate' | 'Sub-Magistrate'
  magistrate: string
  merchants: string[]
}

export type ScheduledRound = {
  round: number
  rotation: number
  assignments: Assignment[]
}
