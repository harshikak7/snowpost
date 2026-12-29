export const stillQuery = matchMedia('(prefers-reduced-motion: reduce)')
export const prefersStill = () => stillQuery.matches
