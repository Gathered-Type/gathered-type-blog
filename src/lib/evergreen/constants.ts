import { sitePack } from '../../site-pack'

// Shared server settings for the evergreen recycler.

export const EVERGREEN_QUEUE = 'evergreen'
export const EVERGREEN_PUBLISH_TASK = 'evergreenPublish'
export const COLLECT_ENGAGEMENT_TASK = 'collectEngagement'

// The scheduler uses the installation’s fixed UTC offset.
export const EDITORIAL_UTC_OFFSET_HOURS = sitePack.editorialUtcOffsetHours

// Default daytime posting window (local hours) + adaptive-timing knobs.
export const DEFAULT_WINDOW_START_HOUR = sitePack.editorialWindowStartHour
export const DEFAULT_WINDOW_END_HOUR = sitePack.editorialWindowEndHour
export const DEFAULT_EPSILON = 0.2 // explore prob for the engagement learner
export const SLOT_MINUTES = 30 // matches the 30-min cron grain
export const PRIOR_WEIGHT = 2 // Bayesian smoothing weight for slot means

// Wait this long after a post before collecting its engagement (within 24–48h).
export const COLLECT_ENGAGEMENT_DELAY_HOURS = 36
