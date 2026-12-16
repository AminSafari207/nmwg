export const WIREGUARD = 'wireguard'
export const UUID = '[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}'
export const CONNECTION_ROW = new RegExp(`^(${UUID}):([^:]+):(yes|no)$`, 'i')
export const TIMEOUT_SECONDS = 30
export const FULL_UUID = new RegExp(`^${UUID}$`, 'i')
