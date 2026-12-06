package app.getvela.wallet

import app.getvela.wallet.feature.wallet.core.PayLink
import java.io.File
import javax.xml.parsers.DocumentBuilderFactory
import org.junit.Assert.assertEquals
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test
import org.w3c.dom.Element

/**
 * The verified App Links (native parity Phase 3): the `/pay` link on either
 * claimed host is a payment request; nothing else of the web wallet's is ours.
 */
class AppLinksTest {
    private val safe = "0x0cb9aEF9713c4a2eA2995FCa68d7355Ce5E27d83"
    private val txHash = "0xed2132b0c8f16940fb0fa92a8fbaed407bed1ed264f61bd9c38e84d56ed0d8aa"
    private val founder = "0x76875e38fc6Bc2dEDCaed807cE00782DB5C0D141"

    @Test
    fun `a pay link on either host is a payment request`() {
        val a = PayLink.parse("https://getvela.app/pay?to=$founder&chain=100&amount=0.001") as PayLink.Pay
        assertEquals(founder, a.to)
        assertEquals("100", a.chain)
        val b = PayLink.parse("https://wallet.getvela.app/pay?to=$founder&chain=1&sym=USDC") as PayLink.Pay
        assertEquals("USDC", b.sym)
    }

    @Test
    fun `anything else is not ours`() {
        assertNull(PayLink.parse(null))
        assertNull(PayLink.parse("not a url"))
        // The web wallet's own pages — a multisig link once — open in the browser, not here.
        assertNull(PayLink.parse("https://wallet.getvela.app/en/wallet#ms=100.$safe.$txHash"))
        assertNull(PayLink.parse("https://wallet.getvela.app/en/connect#abc"))
        assertNull(PayLink.parse("http://wallet.getvela.app/pay?to=$founder"))
        assertNull(PayLink.parse("https://evil.example/pay?to=$founder"))
        // getvela.app is the marketing site: only its /pay is the wallet's.
        assertNull(PayLink.parse("https://getvela.app/en/wallet"))
    }

    private val ns = "http://schemas.android.com/apk/res/android"

    private fun manifest(): Element {
        val root = File(System.getProperty("vela.repo.root"))
        val file = root.resolve("app-android/vela-wallet/app/src/main/AndroidManifest.xml")
        return DocumentBuilderFactory.newInstance().apply { isNamespaceAware = true }.newDocumentBuilder().parse(file).documentElement
    }

    private fun Element.children(tag: String): List<Element> =
        getElementsByTagName(tag).let { list -> (0 until list.length).map { list.item(it) as Element } }

    /**
     * MainActivity claims `/pay` only, one host per verified filter (Android
     * 12+ verifies each host alone) — never a bare wallet page, which would
     * take every web-wallet visit from the browser, and never the connect
     * page, which belongs to members who sign with another wallet.
     */
    @Test
    fun `the activity claims the pay link on each host, and nothing else`() {
        val activity = manifest().children("activity").single { it.getAttributeNS(ns, "name") == ".MainActivity" }
        val claims = activity.children("intent-filter").filter { it.getAttributeNS(ns, "autoVerify") == "true" }.associate { filter ->
            val data = filter.children("data")
            val hosts = data.mapNotNull { it.getAttributeNS(ns, "host").takeIf(String::isNotEmpty) }
            assertEquals("one host per verified filter", 1, hosts.size)
            assertEquals(listOf("https"), data.mapNotNull { it.getAttributeNS(ns, "scheme").takeIf(String::isNotEmpty) })
            val categories = filter.children("category").map { it.getAttributeNS(ns, "name") }
            assertTrue(categories.containsAll(listOf("android.intent.category.DEFAULT", "android.intent.category.BROWSABLE")))
            hosts.single() to data.flatMap { d -> PATH_ATTRS.mapNotNull { a -> d.getAttributeNS(ns, a).takeIf(String::isNotEmpty) } }.toSet()
        }
        assertEquals(setOf("getvela.app", "wallet.getvela.app"), claims.keys)
        assertEquals(setOf("/pay"), claims["getvela.app"])
        assertEquals(setOf("/pay"), claims["wallet.getvela.app"])
        assertTrue(
            "no web-wallet page is claimed anywhere, by any activity or alias",
            manifest().children("data").none { d -> PATH_ATTRS.any { d.getAttributeNS(ns, it).let { v -> "connect" in v || "wallet" in v } } },
        )
        assertTrue("no activity alias", manifest().children("activity-alias").isEmpty())
    }

    /** The file the owner hosts names this package and the keys getvela.app's already names. */
    @Test
    fun `the assetlinks file to host names the package and its release key`() {
        val root = File(System.getProperty("vela.repo.root"))
        val file = root.resolve("app-android/vela-wallet/app-links/assetlinks.json")
        val entries = org.json.JSONArray(file.readText())
        val wallet = (0 until entries.length()).map { entries.getJSONObject(it) }
            .single { it.getJSONObject("target").getString("package_name") == "app.getvela.wallet" }
        val relations = wallet.getJSONArray("relation").let { r -> (0 until r.length()).map(r::getString) }
        assertTrue(relations.contains("delegate_permission/common.handle_all_urls"))
        val prints = wallet.getJSONObject("target").getJSONArray("sha256_cert_fingerprints").let { r -> (0 until r.length()).map(r::getString) }
        assertTrue("the release key", prints.contains(RELEASE_KEY))
        prints.forEach { assertTrue("a SHA-256 fingerprint: $it", Regex("^([0-9A-F]{2}:){31}[0-9A-F]{2}$").matches(it)) }
    }

    private companion object {
        val PATH_ATTRS = listOf("path", "pathPrefix", "pathPattern", "pathAdvancedPattern", "pathSuffix")
        const val RELEASE_KEY = "7D:74:AF:4A:A4:78:CD:B1:C4:02:01:7F:7D:12:7A:99:46:5E:DF:93:25:40:73:0F:5A:19:EE:4D:B9:BA:C8:8B"
    }
}
