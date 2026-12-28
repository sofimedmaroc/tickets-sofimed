import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import type { Database } from '@/types/database'

export async function updateSession(request: NextRequest) {
  const supabaseResponse = NextResponse.next({
    request,
  })

  const supabase = createServerClient<Database>(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            request.cookies.set(name, value)
            supabaseResponse.cookies.set(name, value, options)
          })
        },
      },
    }
  )

  // IMPORTANT: Avoid writing any logic between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  const {
    data: { user },
  } = await supabase.auth.getUser()

  const isDashboardRequest = request.nextUrl.pathname.startsWith("/dashboard")
  const isApiRequest = request.nextUrl.pathname.startsWith("/api/")
  if (user && (isDashboardRequest || isApiRequest)) {
    const { data: profile, error: profileError } = await supabase
      .from("profiles")
      .select("is_active")
      .eq("id", user.id)
      .maybeSingle()

    if (profileError || profile?.is_active !== true) {
      if (profileError) {
        console.error("Unable to verify dashboard account status:", profileError)
      }
      await supabase.auth.signOut({ scope: "local" })
      let response: NextResponse
      if (isApiRequest) {
        response = NextResponse.json(
          { error: profileError ? "account_status_unavailable" : "account_inactive" },
          { status: 401 },
        )
      } else {
        const url = request.nextUrl.clone()
        url.pathname = "/auth/login"
        url.searchParams.set(
          "error",
          profileError ? "account_status_unavailable" : "account_inactive",
        )
        response = NextResponse.redirect(url)
      }
      supabaseResponse.cookies.getAll().forEach((cookie) => {
        response.cookies.set(cookie.name, cookie.value, cookie)
      })
      return response
    }
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is. If you're
  // creating a new response object with NextResponse.redirect() or
  // NextResponse.rewrite(), you must:
  // 1. Pass in the cookies via the request parameter:
  //    NextResponse.redirect(url, { request })
  // 2. Copy over the cookies from the supabaseResponse:
  //    response.cookies.set(supabaseResponse.cookies)

  // Handle root path redirects
  if (request.nextUrl.pathname === '/') {
    if (user) {
      // User is logged in, redirect to dashboard
      const url = request.nextUrl.clone()
      url.pathname = '/dashboard'
      const response = NextResponse.redirect(url)
      // Copy cookies from supabaseResponse
      supabaseResponse.cookies.getAll().forEach((cookie) => {
        response.cookies.set(cookie.name, cookie.value, cookie)
      })
      return response
    } else {
      // User is not logged in, redirect to login
      const url = request.nextUrl.clone()
      url.pathname = '/auth/login'
      const response = NextResponse.redirect(url)
      // Copy cookies from supabaseResponse
      supabaseResponse.cookies.getAll().forEach((cookie) => {
        response.cookies.set(cookie.name, cookie.value, cookie)
      })
      return response
    }
  }

  // Handle other protected routes
  if (
    !user &&
    !request.nextUrl.pathname.startsWith('/auth') &&
    !request.nextUrl.pathname.startsWith('/api')
  ) {
    // no user, potentially respond by redirecting the user to the login page
    const url = request.nextUrl.clone()
    url.pathname = '/auth/login'
    const response = NextResponse.redirect(url)
    // Copy cookies from supabaseResponse
    supabaseResponse.cookies.getAll().forEach((cookie) => {
      response.cookies.set(cookie.name, cookie.value, cookie)
    })
    return response
  }

  return supabaseResponse
}