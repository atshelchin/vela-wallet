package app.getvela.wallet

import app.getvela.wallet.feature.settings.core.DeviceStorage
import kotlinx.coroutines.runBlocking
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class DeviceStorageTest {
    private fun store() = FakeStore(
        mapOf(
            "vela.transactionHistory" to """[{"id":1},{"id":2},{"id":3}]""",
            "vela.customTokens" to """[{"chainId":1},{"chainId":137}]""",
            "vela.balanceCache" to "x".repeat(600),
            "vela.fiatRates.v1" to """{"USD":1}""",
            "vela.perm.https://app.uniswap.org" to """{"grants":[{"a":1}]}""",
            "vela.accounts" to """[{"address":"0x88"}]""",
            "vela.language" to "zh",
        ),
    )

    @Test
    fun `keys file under the drawn rows, with bytes and records`() = runBlocking<Unit> {
        val report = DeviceStorage.measure(store())
        val tx = report.items.first { it.id == "transactions" }
        assertEquals(3, tx.records)
        assertEquals(listOf("vela.transactionHistory"), tx.keys)
        // The address book is gone (spec 111): no row for it.
        assertTrue(report.items.none { it.id == "contacts" })
        assertEquals(listOf("vela.customTokens"), report.items.first { it.id == "custom" }.keys)
        val balances = report.items.first { it.id == "balances" }
        assertEquals(600L, balances.bytes)
        assertNull(balances.records)
        assertEquals(1, report.items.first { it.id == "dapps" }.records)
        // Spec 111: the rate caches are retired — no row draws them (swept at launch instead).
        assertTrue(report.items.none { it.id == "rates" })
        assertEquals(600L, report.bytesOf(DeviceStorage.Group.Cache))
        assertNull(DeviceStorage.itemOfKey("vela.accounts"))
        assertNull(DeviceStorage.itemOfKey("vela.language"))
    }

    @Test
    fun `clearing removes exactly the item's keys, caches all of theirs`() = runBlocking<Unit> {
        val s = store()
        assertTrue(DeviceStorage.clear(s, "custom"))
        assertTrue("vela.customTokens" !in s.values)
        assertTrue("vela.transactionHistory" in s.values)
        assertTrue(DeviceStorage.clearCaches(s))
        assertTrue("vela.balanceCache" !in s.values)
        assertTrue("vela.transactionHistory" in s.values && "vela.accounts" in s.values)
    }

    @Test
    fun `erase sweeps every key of ours, a retired one too, and says what is left`() = runBlocking<Unit> {
        val s = store().apply { values["vela.pendingUploads"] = "[]"; values["vela.theme"] = "dark" }
        val left = DeviceStorage.erase(s)
        assertTrue(left.isEmpty())
        // Erasing means everything (owner, 2026-10-28) — the retired
        // registry outbox (spec 111) included; the confirmation names every
        // multi-key wallet not yet active on Ethereum
        // (`SessionView.unrecoverable`) before it goes.
        assertEquals(emptySet<String>(), s.values.keys)
        val stubborn = store().apply { refuseWrites = true }
        val leftovers = DeviceStorage.erase(stubborn)
        assertEquals(7, leftovers.size)
    }

    /** Spec 072: the hidden balance is a preference — clearing the caches must not reveal balances. */
    @Test
    fun `clearing the caches leaves the hidden balance hidden`() = runBlocking<Unit> {
        val s = store().apply { values["vela.balanceHidden"] = "1" }
        assertTrue(DeviceStorage.clearCaches(s))
        assertEquals("1", s.values["vela.balanceHidden"])
        assertNull(DeviceStorage.itemOfKey("vela.balanceHidden"))
    }
}
