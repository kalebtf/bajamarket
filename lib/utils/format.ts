// Utility to format city names from database format to readable format
// Example: "san_jose_del_cabo" → "San Jose Del Cabo"
export const formatCityName = (city: string): string => {
  if (!city) return ''
  
  return city
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}

// Utility to format state names
export const formatStateName = (state: string): string => {
  if (!state) return ''
  
  return state
    .split('_')
    .map(word => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(' ')
}
