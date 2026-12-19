const tee = 'https://devnet-tee.magicblock.app'

// The SDK exports only its Node barrel. Vite aliases this import to the isolated
// quote verifier, leaving the matchmaker out of the trust decision.
export async function attest(
  endpoint: string,
  verify = async (url: string) => {
    const { verifyTeeRpcIntegrity } = await import('crasho-tee-verify')
    await verifyTeeRpcIntegrity(url)
  },
) {
  const url = new URL(endpoint)
  if (url.origin !== tee || url.pathname !== '/' || url.username || url.password)
    throw Error('Unexpected TEE endpoint')
  let timer: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      verify(tee),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => reject(Error('TEE check timed out')), 20000)
      }),
    ])
    return new Date().toISOString()
  } finally {
    clearTimeout(timer)
  }
}
