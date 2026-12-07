package org.betterboard.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object BetterBoardColors {
    val BgSidebar = Color(0xFF11141C)
    val BgCanvas = Color(0xFF161923)
    val BgSurface = Color(0xFF1E2330)
    val BgRaised = Color(0xFF272D3D)
    val SlateAnchor = Color(0xFF3A4154)
    val SlateAnchorHover = Color(0xFF474F66)
    val SlateRail = Color(0xFF2D3344)
    val SlateRailHover = Color(0xFF5B6582)
    val BorderSubtle = Color(0x14E8ECF4)
    val BorderStrong = Color(0x3891A0C4)
    val TextPrimary = Color(0xFFE8ECF4)
    val TextSecondary = Color(0xFFA5AFC2)
    val TextMuted = Color(0xFF788298)
    val Greentext = Color(0xFF80C289)
    val Accent = Color(0xFFD9A05B)
    val AccentInk = Color(0xFF161923)
    val Danger = Color(0xFFE06C75)
    val DangerSurface = Color(0x33E06C75)
    val PostFlash = Color(0x38D9A05B)
    val OverlayScrim = Color(0xEB0D1017)
    val BadgeDarkScrim = Color(0xD90F1117)
}

object BetterBoardTypography {
    val MonoTabular = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontFeatureSettings = "tnum",
    )

    val MaterialTypography = Typography(
        titleLarge = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.SemiBold,
            fontSize = 18.sp,
            lineHeight = 24.sp,
            color = BetterBoardColors.TextPrimary,
        ),
        titleMedium = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.Medium,
            fontSize = 15.sp,
            lineHeight = 20.sp,
            color = BetterBoardColors.TextPrimary,
        ),
        titleSmall = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.Medium,
            fontSize = 14.sp,
            lineHeight = 19.sp,
            color = BetterBoardColors.TextPrimary,
        ),
        bodyLarge = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.Normal,
            fontSize = 14.sp,
            lineHeight = 21.sp,
            color = BetterBoardColors.TextPrimary,
        ),
        bodyMedium = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.Normal,
            fontSize = 13.5.sp,
            lineHeight = 19.sp,
            color = BetterBoardColors.TextSecondary,
        ),
        bodySmall = TextStyle(
            fontFamily = FontFamily.SansSerif,
            fontWeight = FontWeight.Normal,
            fontSize = 12.sp,
            lineHeight = 16.sp,
            color = BetterBoardColors.TextMuted,
        ),
        labelMedium = TextStyle(
            fontFamily = FontFamily.Monospace,
            fontFeatureSettings = "tnum",
            fontWeight = FontWeight.Medium,
            fontSize = 12.sp,
            lineHeight = 16.sp,
        ),
        labelSmall = TextStyle(
            fontFamily = FontFamily.Monospace,
            fontFeatureSettings = "tnum",
            fontWeight = FontWeight.Normal,
            fontSize = 11.sp,
            lineHeight = 14.sp,
        ),
    )
}

private val BetterBoardColorScheme = darkColorScheme(
    primary = BetterBoardColors.Accent,
    onPrimary = BetterBoardColors.AccentInk,
    secondary = BetterBoardColors.SlateAnchor,
    onSecondary = BetterBoardColors.TextPrimary,
    background = BetterBoardColors.BgCanvas,
    onBackground = BetterBoardColors.TextPrimary,
    surface = BetterBoardColors.BgSurface,
    onSurface = BetterBoardColors.TextPrimary,
    surfaceVariant = BetterBoardColors.BgRaised,
    onSurfaceVariant = BetterBoardColors.TextSecondary,
    outline = BetterBoardColors.BorderStrong,
    outlineVariant = BetterBoardColors.BorderSubtle,
    error = BetterBoardColors.Danger,
    onError = BetterBoardColors.AccentInk,
)

@Composable
fun BetterBoardTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = BetterBoardColorScheme,
        typography = BetterBoardTypography.MaterialTypography,
        content = content,
    )
}
