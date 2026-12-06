package app.getvela.wallet.feature.onboarding.flow

import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.times
import app.getvela.wallet.core.designsystem.components.VelaModalSheet
import app.getvela.wallet.core.designsystem.components.VelaPrimaryButton
import app.getvela.wallet.core.designsystem.components.VelaSecondaryButton
import app.getvela.wallet.core.designsystem.components.VelaTextField
import app.getvela.wallet.core.designsystem.theme.VelaTheme
import app.getvela.wallet.core.designsystem.tokens.VelaFontFamily
import app.getvela.wallet.core.designsystem.tokens.VelaFontWeight
import app.getvela.wallet.core.designsystem.tokens.VelaLeading
import app.getvela.wallet.core.designsystem.tokens.VelaSpacing
import app.getvela.wallet.core.designsystem.tokens.VelaTextSize
import app.getvela.wallet.core.i18n.I18nKeys
import app.getvela.wallet.core.i18n.LocalVelaStrings

/**
 * Spec 111 (D5): the passkey that signed has no account on this device — the
 * login machine's `needs_address`. The wallet's address is asked for, and
 * the signature already made is used with it (`address_entered`): no second
 * passkey prompt. Ethereum and the passkey then decide, never this sheet: a
 * key set read there must derive the address, and the signature must verify
 * under one of its keys — a refusal comes back as its own sheet, with the
 * reason.
 *
 * Cancel (or dismissing the sheet) is the machine's `cancel`: nothing is
 * saved. [reading] — the chain is being read — holds the button in its
 * spinner so a second tap cannot ask twice.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AddressSheet(
    reading: Boolean,
    onContinue: (String) -> Unit,
    onCancel: () -> Unit,
) {
    val strings = LocalVelaStrings.current
    val colors = VelaTheme.colors
    var address by rememberSaveable { mutableStateOf("") }
    VelaModalSheet(
        onDismissRequest = onCancel,
        sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true),
        containerColor = colors.bgRaised,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = VelaSpacing.xl2)
                .padding(bottom = VelaSpacing.xl2)
                .testTag(ADDRESS_SHEET_TAG),
            verticalArrangement = Arrangement.spacedBy(VelaSpacing.md),
        ) {
            Text(
                text = strings.t(I18nKeys.Login.ADDRESS_TITLE),
                color = colors.fgBase,
                fontFamily = VelaFontFamily,
                fontWeight = VelaFontWeight.bold,
                fontSize = VelaTextSize.xl2,
            )
            Text(
                text = strings.t(I18nKeys.Login.ADDRESS_BODY),
                color = colors.fgMuted,
                fontFamily = VelaFontFamily,
                fontSize = VelaTextSize.base,
                lineHeight = VelaLeading.normal * VelaTextSize.base,
            )
            VelaTextField(
                value = address,
                onValueChange = { address = it.trim() },
                label = "",
                placeholder = strings.t(I18nKeys.Login.ADDRESS_PLACEHOLDER),
                modifier = Modifier.testTag(ADDRESS_FIELD_TAG),
            )
            Spacer(modifier = Modifier.height(VelaSpacing.sm))
            VelaPrimaryButton(
                text = strings.t(I18nKeys.Login.ADDRESS_CONTINUE),
                onClick = { onContinue(address) },
                // Whether it is an address is the core's to say (`invalid_address`),
                // with the reason; the button only waits for something to send.
                enabled = address.isNotBlank() && !reading,
                loading = reading,
                modifier = Modifier.fillMaxWidth().testTag(ADDRESS_CONTINUE_TAG),
            )
            VelaSecondaryButton(
                text = strings.t(I18nKeys.Common.CANCEL),
                onClick = onCancel,
                modifier = Modifier.fillMaxWidth(),
            )
        }
    }
}

const val ADDRESS_SHEET_TAG = "sign-in-address-sheet"
const val ADDRESS_FIELD_TAG = "sign-in-address-field"
const val ADDRESS_CONTINUE_TAG = "sign-in-address-continue"
