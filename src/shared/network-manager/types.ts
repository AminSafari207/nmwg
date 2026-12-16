export type Connection = {
  uuid: string
  name: string
  autoconnect: boolean
}

export type SelectionOptions = {
  all?: boolean
  prefix?: string[]
  id?: string[]
}
