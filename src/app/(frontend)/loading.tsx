import { message } from '@/i18n'
import { installationReader } from '@/site-pack/generated/reader'

export default function HomeLoading() {
  return (
    <>
      {installationReader && <installationReader.Loading />}
      <div role="status" className="reader-loading" aria-label={message('loading')}>
        <span />
        <span />
        <span />
      </div>
    </>
  )
}
