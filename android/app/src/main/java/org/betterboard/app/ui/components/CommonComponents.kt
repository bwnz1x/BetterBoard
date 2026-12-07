package org.betterboard.app.ui.components

import android.os.Build
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.BlurredEdgeTreatment
import androidx.compose.ui.draw.blur
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import coil.compose.AsyncImage
import org.betterboard.app.R
import org.betterboard.app.ui.theme.BetterBoardColors

@Composable
fun BetterBoardLogo(
    modifier: Modifier = Modifier,
    size: Dp = 28.dp,
) {
    Image(
        painter = painterResource(id = R.drawable.ic_launcher_foreground_img),
        contentDescription = "BetterBoard",
        contentScale = ContentScale.Crop,
        modifier = modifier
            .size(size)
            .clip(RoundedCornerShape(8.dp))
            .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(8.dp)),
    )
}

@Composable
fun SfwThumbnail(
    imageUrl: String?,
    contentDescription: String?,
    sfwMode: Boolean,
    modifier: Modifier = Modifier,
    cornerRadius: Dp = 8.dp,
    showBorder: Boolean = true,
    onRevealedClick: (() -> Unit)? = null,
    overlayContent: (@Composable () -> Unit)? = null,
) {
    var peeked by remember(imageUrl, sfwMode) { mutableStateOf(false) }
    val masked = sfwMode && !peeked
    val shape = RoundedCornerShape(cornerRadius)

    val clickModifier = when {
        masked -> Modifier.clickable { peeked = true }
        onRevealedClick != null -> Modifier.clickable(onClick = onRevealedClick)
        else -> Modifier
    }

    Box(
        modifier = modifier
            .clip(shape)
            .background(BetterBoardColors.BgSidebar)
            .then(if (showBorder) Modifier.border(1.dp, BetterBoardColors.BorderSubtle, shape) else Modifier)
            .then(clickModifier),
        contentAlignment = Alignment.Center,
    ) {
        if (imageUrl != null) {
            val imageModifier = if (masked && Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                Modifier
                    .fillMaxSize()
                    .graphicsLayer {
                        scaleX = 1.06f
                        scaleY = 1.06f
                    }
                    .blur(14.dp, edgeTreatment = BlurredEdgeTreatment.Rectangle)
            } else {
                Modifier.fillMaxSize()
            }

            AsyncImage(
                model = imageUrl,
                contentDescription = contentDescription,
                contentScale = ContentScale.Crop,
                modifier = imageModifier,
            )

            if (masked) {
                val veilAlpha = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) 0.25f else 0.94f
                Box(
                    modifier = Modifier
                        .fillMaxSize()
                        .background(BetterBoardColors.BgSidebar.copy(alpha = veilAlpha)),
                    contentAlignment = Alignment.Center,
                ) {
                    Icon(
                        imageVector = Icons.Outlined.VisibilityOff,
                        contentDescription = "Reveal SFW thumbnail",
                        tint = BetterBoardColors.TextSecondary,
                        modifier = Modifier
                            .background(BetterBoardColors.BadgeDarkScrim, RoundedCornerShape(6.dp))
                            .padding(5.dp)
                            .size(16.dp),
                    )
                }
            }
        } else {
            Icon(
                imageVector = Icons.Outlined.Image,
                contentDescription = null,
                tint = BetterBoardColors.TextMuted,
                modifier = Modifier.size(20.dp),
            )
        }

        if (overlayContent != null) {
            overlayContent()
        }
    }
}
