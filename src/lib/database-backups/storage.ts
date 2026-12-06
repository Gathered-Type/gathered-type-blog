import {
  AbortMultipartUploadCommand,
  DeleteObjectCommand,
  HeadObjectCommand,
  ListObjectsV2Command,
  S3Client,
  S3ServiceException,
} from '@aws-sdk/client-s3'
import { Upload } from '@aws-sdk/lib-storage'
import { randomUUID } from 'node:crypto'
import type { Readable } from 'node:stream'

import { expiredBackupKeys, type BackupStorage } from './logic'
import { BackupError } from './transfer'

export function createBackupStorage(config: BackupStorage) {
  const client = new S3Client({
    endpoint: config.endpoint,
    region: config.region,
    credentials: config.credentials,
    forcePathStyle: true,
    requestChecksumCalculation: 'WHEN_REQUIRED',
    maxAttempts: 2,
    requestHandler: {
      connectionTimeout: 5_000,
      requestTimeout: 30_000,
      throwOnRequestTimeout: true,
    },
  })
  const bucket = config.bucket

  async function head(key: string, abortSignal: AbortSignal) {
    try {
      return await client.send(new HeadObjectCommand({ Bucket: bucket, Key: key }), { abortSignal })
    } catch (error) {
      if (error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404) return null
      throw error
    }
  }

  async function stream(key: string, signal: AbortSignal) {
    if (await head(key, signal)) return null

    // The name was free at preflight. Conditional writes still protect it
    // against another writer taking it before this upload commits.
    const owner = randomUUID()
    const object = { Bucket: bucket, Key: key }
    let conditionalConflict = false
    let uploadCompleted = false
    let verifiedEmpty = false
    let multipartId: string | undefined
    let uploadSignal: AbortSignal | undefined

    // Upload doesn't pass a signal to its S3 commands. Forward the deadline
    // to its HTTP requests and let its workers settle before cleaning the key.
    const handler = client.config.requestHandler
    const handle = handler.handle.bind(handler)
    handler.handle = (request, options) =>
      handle(request, {
        ...options,
        abortSignal:
          (options && 'abortSignal' in options ? options.abortSignal : undefined) ??
          (request.method === 'DELETE' ? undefined : uploadSignal),
      })
    client.middlewareStack.add(
      (next, context) => async (args) => {
        const result = await next(args)
        if (
          context.commandName === 'CreateMultipartUploadCommand' &&
          'UploadId' in result.output &&
          typeof result.output.UploadId === 'string'
        ) {
          multipartId = result.output.UploadId
        }
        if (
          context.commandName === 'AbortMultipartUploadCommand' ||
          context.commandName === 'CompleteMultipartUploadCommand'
        ) {
          multipartId = undefined
        }
        return result
      },
      { name: 'trackBackupMultipartUpload', step: 'initialize' },
    )

    return {
      key,
      async upload(stdout: Readable, signal: AbortSignal) {
        uploadSignal = signal
        const writer = new Upload({
          client,
          params: {
            ...object,
            Body: stdout,
            ContentType: 'application/octet-stream',
            IfNoneMatch: '*',
            Metadata: { 'backup-run': owner },
          },
          partSize: 16 * 1024 * 1024,
          queueSize: 2,
        })
        try {
          await writer.done()
          uploadCompleted = true
        } catch (error) {
          conditionalConflict =
            error instanceof S3ServiceException &&
            (error.$metadata.httpStatusCode === 412 || error.$metadata.httpStatusCode === 409)
          await writer.abort()
          throw new BackupError('uploadFailed')
        } finally {
          uploadSignal = undefined
        }
      },
      async verify(signal: AbortSignal) {
        const result = await head(key, signal)
        if (
          !result ||
          result.Metadata?.['backup-run'] !== owner ||
          result.ContentLength === undefined
        ) {
          throw new BackupError('verificationFailed')
        }
        verifiedEmpty = result.ContentLength === 0
        return result.ContentLength
      },
      async cleanup() {
        const abortSignal = AbortSignal.timeout(15_000)
        if (uploadCompleted) {
          if (!verifiedEmpty) return
          const result = await head(key, abortSignal)
          if (result?.ContentLength !== 0 || result.Metadata?.['backup-run'] !== owner) return
          await client.send(new DeleteObjectCommand(object), { abortSignal })
          return
        }
        // An unsuccessful CompleteMultipartUpload can still leave an object
        // or parts. Attempt both cleanups even if one request fails.
        const results = await Promise.allSettled([
          multipartId &&
            client
              .send(new AbortMultipartUploadCommand({ ...object, UploadId: multipartId }), {
                abortSignal,
              })
              .catch((error: unknown) => {
                if (
                  !(error instanceof S3ServiceException && error.$metadata.httpStatusCode === 404)
                ) {
                  throw error
                }
              }),
          (async () => {
            const result = await head(key, abortSignal)
            const storedOwner = result?.Metadata?.['backup-run']
            // Some stores drop metadata. Since preflight found no object,
            // clean up that key unless another writer is known to own it.
            if (result && (storedOwner === owner || (!storedOwner && !conditionalConflict))) {
              await client.send(new DeleteObjectCommand(object), { abortSignal })
            }
          })(),
        ])
        if (results.some((result) => result.status === 'rejected')) {
          throw new BackupError('cleanupFailed')
        }
      },
    }
  }

  async function prune(
    database: string,
    retention: number,
    keepKey: string,
    abortSignal: AbortSignal,
  ) {
    const keys: string[] = []
    let continuation: string | undefined
    do {
      const page = await client.send(
        new ListObjectsV2Command({
          Bucket: bucket,
          Prefix: `${config.prefix}/${database}-`,
          ContinuationToken: continuation,
        }),
        { abortSignal },
      )
      for (const object of page.Contents ?? []) {
        if (object.Key && object.Key !== keepKey) keys.push(object.Key)
      }
      continuation = page.IsTruncated ? page.NextContinuationToken : undefined
    } while (continuation)

    let failed = false
    for (const key of expiredBackupKeys(keys, config.prefix, database, retention - 1)) {
      abortSignal.throwIfAborted()
      try {
        await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: key }), { abortSignal })
      } catch {
        failed = true
      }
    }
    if (failed) throw new BackupError('retentionFailed')
  }

  return { stream, prune, destroy: () => client.destroy() }
}
