package com.betagors.localpdf.theme

import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.Typography
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

object LocalPdfColors {
    val White = Color(0xFFFFFFFF)
    val OffWhite = Color(0xFFFAFAFA)
    val SurfaceMuted = Color(0xFFF4F4F5)
    val BorderLight = Color(0xFFE4E4E7)
    val BorderMedium = Color(0xFFD4D4D8)

    val Black = Color(0xFF111111)
    val TextSecondary = Color(0xFF52525B)

    val CrimsonRed = Color(0xFFC81E1E)
    val CrimsonRedDark = Color(0xFF991B1B)
    val CrimsonRedTint = Color(0xFFFEE2E2)
}

private val LocalPdfLightColorScheme = lightColorScheme(
    primary = LocalPdfColors.CrimsonRed,
    onPrimary = LocalPdfColors.White,
    primaryContainer = LocalPdfColors.CrimsonRedTint,
    onPrimaryContainer = LocalPdfColors.CrimsonRedDark,
    secondary = LocalPdfColors.Black,
    onSecondary = LocalPdfColors.White,
    secondaryContainer = LocalPdfColors.SurfaceMuted,
    onSecondaryContainer = LocalPdfColors.Black,
    background = LocalPdfColors.White,
    onBackground = LocalPdfColors.Black,
    surface = LocalPdfColors.White,
    onSurface = LocalPdfColors.Black,
    surfaceVariant = LocalPdfColors.SurfaceMuted,
    onSurfaceVariant = LocalPdfColors.TextSecondary,
    surfaceContainerLowest = LocalPdfColors.White,
    surfaceContainerLow = LocalPdfColors.OffWhite,
    surfaceContainer = LocalPdfColors.SurfaceMuted,
    outline = LocalPdfColors.BorderMedium,
    outlineVariant = LocalPdfColors.BorderLight,
    error = LocalPdfColors.CrimsonRedDark,
    onError = LocalPdfColors.White,
)

private val LocalPdfTypography = Typography(
    headlineLarge = TextStyle(
        fontWeight = FontWeight.Bold,
        fontSize = 28.sp,
        lineHeight = 34.sp,
        letterSpacing = (-0.5).sp,
        color = LocalPdfColors.Black,
    ),
    headlineSmall = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 20.sp,
        lineHeight = 26.sp,
        color = LocalPdfColors.Black,
    ),
    titleMedium = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 16.sp,
        lineHeight = 22.sp,
        color = LocalPdfColors.Black,
    ),
    bodyLarge = TextStyle(
        fontWeight = FontWeight.Normal,
        fontSize = 16.sp,
        lineHeight = 24.sp,
        color = LocalPdfColors.Black,
    ),
    bodyMedium = TextStyle(
        fontWeight = FontWeight.Normal,
        fontSize = 14.sp,
        lineHeight = 20.sp,
        color = LocalPdfColors.TextSecondary,
    ),
    labelLarge = TextStyle(
        fontWeight = FontWeight.SemiBold,
        fontSize = 14.sp,
        lineHeight = 20.sp,
    ),
)

private val LocalPdfShapes = Shapes(
    small = RoundedCornerShape(8.dp),
    medium = RoundedCornerShape(12.dp),
    large = RoundedCornerShape(16.dp),
)

@Composable
fun LocalPdfTheme(
    content: @Composable () -> Unit,
) {
    MaterialTheme(
        colorScheme = LocalPdfLightColorScheme,
        typography = LocalPdfTypography,
        shapes = LocalPdfShapes,
        content = content,
    )
}
