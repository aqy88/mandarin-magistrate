export type Assignment = {
  magistrate: string
  merchants: string[]
}

export type ScheduledRound = {
  round: number
  rotation: number
  assignments: Assignment[]
}
