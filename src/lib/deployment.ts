// Resolve integration configuration on the server.
import { sitePack } from '../site-pack'
import { siteUrl } from './site-origin'
import type { DownloadGateSettings } from './download-campaign'

export const publicOrigin = new URL(siteUrl).origin
export const formsOrigin = (process.env.NEXT_PUBLIC_DOWNLOAD_FORMS_ORIGIN || sitePack.formsOrigin)?.replace(/\/+$/, '')
export const downloadCampaign = process.env.NEXT_PUBLIC_DOWNLOAD_CAMPAIGN?.trim() || sitePack.downloadCampaign
export const downloadConsentVersion = process.env.NEXT_PUBLIC_DOWNLOAD_CONSENT_VERSION || sitePack.downloadConsentVersion

export function getDownloadGateSettings(): DownloadGateSettings | null {
  if (!formsOrigin || !downloadCampaign || !downloadConsentVersion) return null
  const path = `${formsOrigin}${sitePack.downloadPath}/${encodeURIComponent(downloadCampaign)}`
  const usesInstallationCampaign =
    downloadCampaign === sitePack.downloadCampaign &&
    downloadConsentVersion === sitePack.downloadConsentVersion &&
    (formsOrigin === sitePack.formsOrigin ||
      (sitePack.previousFormsVariable && formsOrigin === process.env[sitePack.previousFormsVariable]?.replace(/\/+$/, '')))
  return {
    campaign: {
      path,
      consentVersion: downloadConsentVersion,
      proofKey: (usesInstallationCampaign && sitePack.downloadProofKey) ||
        `book-download:${path}:${downloadConsentVersion}`,
    },
    privacyUrl: process.env.NEXT_PUBLIC_DOWNLOAD_PRIVACY_URL || sitePack.downloadPrivacyUrl,
    fineprint: process.env.NEXT_PUBLIC_DOWNLOAD_CONSENT_NOTE || sitePack.downloadConsentNote || '',
    emailOptIn: sitePack.downloadEmailOptIn,
    phoneOptIn: sitePack.downloadPhoneOptIn,
  }
}
