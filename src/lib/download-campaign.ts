export type Locale = 'km' | 'en'

export type DownloadCampaign = { path: string; consentVersion: string; proofKey: string }

export type DownloadGateSettings = {
  campaign: DownloadCampaign
  privacyUrl?: string
  fineprint: string
  emailOptIn?: string
  phoneOptIn?: string
}

const FORM_TOKEN_TTL_MS = 14 * 60 * 1000

export interface SignupFields {
  name: string
  email: string
  phone: string
  organization: string
  emailOptIn: boolean
  phoneOptIn: boolean
  website: string
}

export interface SignupResult {
  ok: true
  email: 'not_provided' | 'stored' | 'confirmation_pending'
  phone: 'not_provided' | 'stored_unverified'
  proof: string | null
}

export class CampaignError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    readonly retryAfter?: number,
  ) {
    super(code)
  }
}

let formToken: { path: string; value: string; siteKey?: string; fetchedAt: number } | null = null
let memoryProof: { key: string; value: string } | null = null

async function readJson(response: Response) {
  const body = await response.json().catch(() => ({}))
  if (!response.ok) {
    const retry = Number(response.headers.get('Retry-After'))
    throw new CampaignError(
      response.status,
      body?.code || 'unavailable',
      Number.isFinite(retry) && retry > 0 ? retry : undefined,
    )
  }
  return body
}

async function currentFormToken(path: string, refresh = false) {
  if (!refresh && formToken?.path === path && Date.now() - formToken.fetchedAt < FORM_TOKEN_TTL_MS)
    return formToken
  const config = await readJson(
    await fetch(path, { cache: 'no-store', credentials: 'omit' }),
  )
  formToken = { path, value: config.formToken, siteKey: config.turnstileSiteKey, fetchedAt: Date.now() }
  return formToken
}

/** Seconds since the epoch at which a proof stops unlocking downloads (its first field). */
function proofExpiry(proof: string) {
  const expires = Number(proof.split('.')[0])
  return Number.isFinite(expires) ? expires : 0
}

const fresh = (proof: string | null) =>
  Boolean(proof && proofExpiry(proof) * 1000 > Date.now() + 60_000)

export function hasProof(proofKey: string): boolean {
  try {
    const proof = window.localStorage.getItem(proofKey)
    if (fresh(proof)) return true
    if (proof) window.localStorage.removeItem(proofKey)
  } catch {
    // Storage can be blocked (private mode); the visitor then signs up each visit.
  }
  return memoryProof?.key === proofKey && fresh(memoryProof.value)
}

function saveProof(proofKey: string, proof: string) {
  memoryProof = { key: proofKey, value: proof }
  try {
    window.localStorage.setItem(proofKey, proof)
  } catch {
    // Kept in memory for this page only.
  }
}

/**
 * Records the signup and stores the returned proof. A retry of the same submission must reuse
 * `requestId`; the service then returns the original outcome instead of a second signup.
 */
export async function signup(
  { path, consentVersion, proofKey }: DownloadCampaign,
  fields: SignupFields,
  locale: Locale,
  requestId: string,
  verify: (siteKey: string, action: string) => Promise<string>,
): Promise<SignupResult> {
  const send = async (config: Awaited<ReturnType<typeof currentFormToken>>) => {
    const turnstile = config.siteKey ? await verify(config.siteKey, 'signup') : undefined
    return readJson(
      await fetch(`${path}/signups`, {
        method: 'POST',
        credentials: 'omit',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...fields,
          locale,
          consentVersion,
          requestId,
          turnstile,
          formToken: config.value,
        }),
      }),
    )
  }
  let result: SignupResult
  try {
    result = await send(await currentFormToken(path))
  } catch (error) {
    if (!(error instanceof CampaignError) || error.code !== 'form_token') throw error
    result = await send(await currentFormToken(path, true))
  }
  if (result.proof) saveProof(proofKey, result.proof)
  return result
}
