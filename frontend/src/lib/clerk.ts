import { Clerk } from '@clerk/clerk-js'

const publishableKey = import.meta.env.VITE_CLERK_PUBLISHABLE_KEY || ''

let clerkInstance: Clerk | null = null
let initPromise: Promise<Clerk | null> | null = null

export async function getClerk(): Promise<Clerk | null> {
  if (!publishableKey || publishableKey.includes('YOUR_CLERK_PUBLISHABLE_KEY')) {
    return null
  }

  if (clerkInstance) return clerkInstance

  if (!initPromise) {
    initPromise = (async () => {
      try {
        const clerk = new Clerk(publishableKey)
        await clerk.load()
        clerkInstance = clerk
        return clerk
      } catch (err) {
        console.error('Gagal menginisialisasi Clerk:', err)
        return null
      }
    })()
  }

  return initPromise
}

export async function loginWithOAuth(provider: 'google' | 'github') {
  const clerk = await getClerk()
  if (!clerk) {
    alert('Silakan isi VITE_CLERK_PUBLISHABLE_KEY di file frontend/.env terlebih dahulu!')
    return
  }

  const strategy = provider === 'github' ? 'oauth_github' : 'oauth_google'

  try {
    if (clerk.client) {
      const signIn = await clerk.client.signIn.create({
        strategy,
        redirectUrl: window.location.origin,
        actionCompleteRedirectUrl: window.location.origin,
      })
      const factor = signIn.supportedFirstFactors?.find(
        (f: any) => f.strategy === strategy
      ) as any
      if (factor?.externalVerificationRedirectURL) {
        window.location.href = factor.externalVerificationRedirectURL.href || factor.externalVerificationRedirectURL
        return
      }
    }
    clerk.redirectToSignIn({ signInForceRedirectUrl: window.location.origin })
  } catch (err: any) {
    console.error(`Clerk ${provider} login error:`, err)
    alert(err.message || `Gagal login dengan ${provider} via Clerk`)
  }
}

export async function loginWithGoogle() {
  return loginWithOAuth('google')
}

export async function loginWithGitHub() {
  return loginWithOAuth('github')
}

export async function getClerkToken(): Promise<string | null> {
  const clerk = await getClerk()
  if (clerk?.session) {
    const token = await clerk.session.getToken()
    if (token) return token
  }
  return localStorage.getItem('notezzz_token')
}

export async function logoutClerk() {
  const clerk = await getClerk()
  if (clerk?.session) {
    await clerk.signOut()
  }
  localStorage.removeItem('notezzz_token')
  localStorage.removeItem('notezzz_user')
}
