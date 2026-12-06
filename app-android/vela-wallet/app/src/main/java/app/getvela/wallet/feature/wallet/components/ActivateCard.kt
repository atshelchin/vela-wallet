package app.getvela.wallet.feature.wallet.components

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.times
import app.getvela.wallet.core.designsystem.components.VelaCard
import app.getvela.wallet.core.designsystem.components.VelaPrimaryButton
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaFontWeight
import app.getvela.wallet.core.designsystem.tokens.VelaLeading
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.designsystem.tokens.VelaTextSize
import app.getvela.wallet.feature.wallet.ActivateCardModel

/**
 * Spec 111 "Activate": the one card the home shows while the wallet is not
 * active on Ethereum — what activating is, the address (the same on Ethereum
 * as everywhere), the quoted network fee, how much more ETH it needs when the
 * balance does not cover it, and **Activate**, enabled only once it does.
 *
 * Every fact is the core's (`activate_card`); this draws them. Activate opens
 * the ordinary send as the activation (`SendOpenParams.activate`): quoted,
 * previewed, signed and submitted like any send, paid from the wallet's ETH.
 */
@Composable
fun ActivateCard(
    model: ActivateCardModel,
    modifier: Modifier = Modifier,
    onActivate: (() -> Unit)? = null,
) {
    val colors = VelaTheme.colors
    VelaCard(modifier = modifier.fillMaxWidth().testTag(ACTIVATE_CARD_TAG)) {
        Column(modifier = Modifier.fillMaxWidth().padding(VelaSpacing.xl)) {
            Text(
                text = model.title,
                color = colors.fgBase,
                fontFamily = VelaFontFamily,
                fontWeight = VelaFontWeight.semibold,
                fontSize = VelaTextSize.lg,
            )
            Spacer(modifier = Modifier.height(VelaSpacing.sm))
            Text(
                text = model.body,
                color = colors.fgMuted,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.sm,
                lineHeight = VelaLeading.normal * VelaTextSize.sm,
            )
            Spacer(modifier = Modifier.height(VelaSpacing.lg))
            Text(
                text = model.addressLabel,
                color = colors.fgSubtle,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.xs,
            )
            Text(
                text = model.address,
                color = colors.fgBase,
                fontFamily = app.getvela.wallet.core.designsystem.tokens.VelaMonoFontFamily,
                fontSize = VelaTextSize.sm,
                modifier = Modifier.testTag(ACTIVATE_ADDRESS_TAG),
            )
            Spacer(modifier = Modifier.height(VelaSpacing.md))
            Text(
                text = model.fee,
                color = colors.fgBase,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.sm,
                modifier = Modifier.testTag(ACTIVATE_FEE_TAG),
            )
            model.shortfall?.let { needed ->
                Spacer(modifier = Modifier.height(VelaSpacing.xs))
                Text(
                    text = needed,
                    color = colors.warningBase,
                    fontFamily = VelaFontFamily,
                    fontSize = VelaTextSize.sm,
                    modifier = Modifier.testTag(ACTIVATE_SHORTFALL_TAG),
                )
            }
            Spacer(modifier = Modifier.height(VelaSpacing.lg))
            VelaPrimaryButton(
                text = model.action,
                onClick = { onActivate?.invoke() },
                enabled = model.enabled && onActivate != null,
                modifier = Modifier.fillMaxWidth().testTag(ACTIVATE_BUTTON_TAG),
            )
        }
    }
}

const val ACTIVATE_CARD_TAG = "home-activate-card"
const val ACTIVATE_ADDRESS_TAG = "home-activate-address"
const val ACTIVATE_FEE_TAG = "home-activate-fee"
const val ACTIVATE_SHORTFALL_TAG = "home-activate-shortfall"
const val ACTIVATE_BUTTON_TAG = "home-activate-button"
