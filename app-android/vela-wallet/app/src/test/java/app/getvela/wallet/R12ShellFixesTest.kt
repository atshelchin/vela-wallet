package app.getvela.wallet

import app.getvela.wallet.core.net.VelaHttp
import java.io.File
import java.net.ServerSocket
import java.net.Socket
import java.util.concurrent.atomic.AtomicInteger
import kotlin.concurrent.thread
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * Round 12's Android shell fixes, read through the builders the screens
 * draw from — the core's views in (as JSON), what the app says out — and the
 * transport the multisig service and the relay are read through.
 */
class R12ShellFixesTest {

    private val repoRoot = File(System.getProperty("vela.repo.root") ?: error("vela.repo.root not set"))
    private val assets = File(repoRoot, "assets/i18n")

    // -- r12-7: the one short form ------------------------------------------------------

    @Test
    fun no_android_source_keeps_a_4_plus_4_short_form() {
        val dir = File(repoRoot, "app-android/vela-wallet/app/src")
        val offenders = dir.walkTopDown().filter { it.isFile && it.extension == "kt" && !it.path.contains("/test/") && !it.path.contains("/androidTest/") }
            .flatMap { file ->
                file.readLines().mapIndexedNotNull { i, line ->
                    if (line.contains("take(6)}…") || line.contains("take(6) + \"…\"") || line.contains("take(6) + \"\\u2026\"")) "${file.name}:${i + 1}" else null
                }
            }.toList()
        assertEquals(emptyList<String>(), offenders)
    }

    // -- r12-5 / r12-6: a pooled connection a server closed is not an outage ---------------

    /**
     * A one-thread HTTP server on 127.0.0.1: answers each request with [status]
     * line [version], then — [closeAfter] — closes the connection, as an HTTP/1.0
     * server (the fork's relay) or an idle keep-alive timeout (node's 5 s; the
     * dev fault proxy) does. Counts the connections it took.
     */
    private class Server(val version: String, val closeAfter: Boolean) : AutoCloseable {
        val socket = ServerSocket(0)
        val connections = AtomicInteger()
        val port get() = socket.localPort
        private val loop = thread(isDaemon = true) {
            while (!socket.isClosed) {
                val client = runCatching { socket.accept() }.getOrNull() ?: break
                connections.incrementAndGet()
                thread(isDaemon = true) { serve(client) }
            }
        }

        private fun serve(client: Socket) = client.use { c ->
            val input = c.getInputStream().bufferedReader()
            while (true) {
                val first = input.readLine() ?: return
                if (first.isEmpty()) continue
                while (true) { val h = input.readLine() ?: return; if (h.isEmpty()) break }
                val body = """{"ok":true}"""
                c.getOutputStream().write("$version 200 OK\r\nContent-Type: application/json\r\nContent-Length: ${body.length}\r\n\r\n$body".toByteArray())
                c.getOutputStream().flush()
                if (closeAfter) return
            }
        }

        override fun close() = socket.close()
    }

    private fun get(port: Int) = Request.Builder().url("http://127.0.0.1:$port/api/proposals").get().build()

    /**
     * r12-5 (round 12): every mailbox read the service took answered 200, yet
     * the home said "Multisig service unreachable" through Retry and after the
     * faults cleared. The read that failed was on a POOLED connection the
     * server side had already closed — answered `http_unreachable`, which the
     * core counts as the service away. An HTTP/1.0 answer now ends its
     * connection, and a read that meets a dead pooled one is asked again on a
     * new one.
     */
    @Test
    fun an_http_1_0_answer_is_never_reused_and_every_read_is_answered() {
        Server("HTTP/1.0", closeAfter = true).use { server ->
            // The plain client, no asking again: the close itself is what keeps the pool clean.
            repeat(5) {
                VelaHttp.client.newCall(get(server.port)).execute().use { assertEquals(200, it.code) }
                Thread.sleep(50)
            }
            assertEquals("a connection each: none reused after the server closed it", 5, server.connections.get())
        }
    }

    @Test
    fun a_read_on_a_pooled_connection_the_server_closed_is_asked_again() {
        // HTTP/1.1, keep-alive by default — and the server closes anyway (an idle timeout).
        Server("HTTP/1.1", closeAfter = true).use { server ->
            VelaHttp.execute(VelaHttp.client, get(server.port)).use { assertEquals(200, it.code) }
            Thread.sleep(200) // the server's close lands; okhttp still holds the socket
            VelaHttp.execute(VelaHttp.client, get(server.port)).use { assertEquals("answered, never an outage", 200, it.code) }
            assertEquals(2, server.connections.get())
        }
    }

    @Test
    fun a_write_goes_on_a_connection_of_its_own() {
        Server("HTTP/1.1", closeAfter = true).use { server ->
            VelaHttp.execute(VelaHttp.client, get(server.port)).use { assertEquals(200, it.code) }
            Thread.sleep(200)
            val post = Request.Builder().url("http://127.0.0.1:${server.port}/api/proposals")
                .post("{}".toRequestBody(null)).build()
            VelaHttp.execute(VelaHttp.client, post).use { assertEquals("sent once, on a new connection", 200, it.code) }
        }
    }

    @Test
    fun the_pool_keeps_an_idle_connection_under_common_server_idle_timeouts() {
        assertTrue(VelaHttp.POOL_KEEP_ALIVE_SECONDS < 5)
        assertFalse("okhttp never sends a write twice on its own", VelaHttp.client.retryOnConnectionFailure)
    }
}
