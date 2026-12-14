// @vitest-environment jsdom
// @vitest-environment-options { "url": "https://fluidd.home.ressukka.net/#/home" }
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { WebSocketClient } from '../socketClient'
import type { TypedStore } from '@/store'

class MockWebSocket {
  static readonly OPEN = 1
  readyState = 0
  onopen: (() => void) | null = null
  onclose: ((event: CloseEvent) => void) | null = null
  onerror: ((event: Event) => void) | null = null
  onmessage: ((event: MessageEvent) => void) | null = null
  close = vi.fn()
  send = vi.fn()
}

const createMockStore = (overrides?: {
  apiUrl?: string
  socketUrl?: string
  status?: string
}) => {
  const state = {
    config: {
      apiUrl: overrides?.apiUrl ?? 'https://bluev2.home.ressukka.net',
      socketUrl: overrides?.socketUrl ?? 'wss://bluev2.home.ressukka.net/websocket'
    },
    socket: {
      status: overrides?.status ?? 'connecting',
      retry: null,
      stalled: false
    }
  }

  return {
    state,
    typedDispatch: vi.fn((action: string, payload?: unknown) => {
      if (action === 'socket/onSetStatus' && typeof payload === 'string') {
        state.socket.status = payload
      }
    }),
    typedCommit: vi.fn(),
    dispatch: vi.fn()
  } as unknown as TypedStore
}

describe('WebSocketClient auth redirect', () => {
  let lastSocket: MockWebSocket | null = null
  let assignMock: ReturnType<typeof vi.fn<(url: string) => void>>
  let fetchMock: ReturnType<typeof vi.fn>

  const trackSocket = (socket: MockWebSocket) => {
    lastSocket = socket
  }

  beforeEach(() => {
    lastSocket = null

    class StubWebSocket extends MockWebSocket {
      constructor () {
        super()
        trackSocket(this)
      }
    }
    vi.stubGlobal('WebSocket', StubWebSocket)

    assignMock = vi.fn<(url: string) => void>()

    fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)
  })

  afterEach(() => {
    vi.restoreAllMocks()
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('redirects to X-Auth-Login-Url with encoded return_url on 401 during initial connect', async () => {
    fetchMock.mockResolvedValue(new Response(null, {
      status: 401,
      headers: {
        'X-Auth-Login-Url': 'https://auth.home.ressukka.net/oauth2/dex?redirect_url={return_url}'
      }
    }))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(assignMock).toHaveBeenCalledTimes(1)
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'https://bluev2.home.ressukka.net/server/info',
      expect.objectContaining({
        credentials: 'include',
        headers: { Accept: 'application/json' }
      })
    )
    expect(assignMock).toHaveBeenCalledWith(
      'https://auth.home.ressukka.net/oauth2/dex?redirect_url=https%3A%2F%2Ffluidd.home.ressukka.net%2F%23%2Fhome'
    )

    client.close()
  })

  it('strips trailing slashes from apiUrl when fetching /server/info', async () => {
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }))

    const store = createMockStore({ apiUrl: 'https://bluev2.home.ressukka.net///' })
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })

    expect(fetchMock).toHaveBeenCalledWith(
      'https://bluev2.home.ressukka.net/server/info',
      expect.any(Object)
    )

    client.close()
  })

  it('does not redirect when 401 lacks X-Auth-Login-Url or response is 200', async () => {
    fetchMock.mockResolvedValueOnce(new Response(null, { status: 401 }))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(assignMock).not.toHaveBeenCalled()

    client.close()
  })

  it('ignores non-http(s) X-Auth-Login-Url schemes', async () => {
    fetchMock.mockResolvedValue(new Response(null, {
      status: 401,
      headers: {
        'X-Auth-Login-Url': 'javascript:alert(1)'
      }
    }))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(assignMock).not.toHaveBeenCalled()

    client.close()
  })

  it('handles fetch errors gracefully without throwing or redirecting', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    lastSocket?.onclose?.(new CloseEvent('close'))
    await vi.waitFor(() => {
      expect(fetchMock).toHaveBeenCalledTimes(1)
    })
    expect(assignMock).not.toHaveBeenCalled()

    client.close()
  })

  it('does not check auth redirect on subsequent reconnect attempts', async () => {
    vi.useFakeTimers()
    fetchMock.mockResolvedValue(new Response(null, { status: 200 }))

    const store = createMockStore()
    const client = new WebSocketClient({ store, onRedirect: assignMock })
    client.connect()

    // First close (retryCount === 0) triggers checkAuthRedirect
    lastSocket?.onclose?.(new CloseEvent('close'))
    await Promise.resolve()
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    // Advance timer to trigger reconnect (retryCount === 1)
    await vi.advanceTimersByTimeAsync(20_000)
    lastSocket?.onclose?.(new CloseEvent('close'))

    await Promise.resolve()
    await Promise.resolve()
    expect(fetchMock).toHaveBeenCalledTimes(1)

    client.close()
  })
})
