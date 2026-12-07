package org.betterboard.app.ui.screens

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.SubdirectoryArrowRight
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.betterboard.app.data.api.getThumbnailUrl
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.parser.formatFileSize
import org.betterboard.app.ui.components.SfwThumbnail
import org.betterboard.app.ui.theme.BetterBoardColors
import org.betterboard.app.ui.theme.BetterBoardTypography

private enum class GalleryFilter {
    ALL,
    IMAGES,
    VIDEOS,
}

@Composable
fun MediaGalleryOverlay(
    board: String,
    mediaPosts: List<RawPost>,
    sfwMode: Boolean,
    onSelectMedia: (Long) -> Unit,
    onJumpToPost: (Long) -> Unit,
    onClose: () -> Unit,
) {
    var filter by rememberSaveable { mutableStateOf(GalleryFilter.ALL) }

    val videoCount = remember(mediaPosts) { mediaPosts.count { it.isVideo } }
    val imageCount = mediaPosts.size - videoCount
    val visiblePosts = remember(mediaPosts, filter) {
        when (filter) {
            GalleryFilter.ALL -> mediaPosts
            GalleryFilter.IMAGES -> mediaPosts.filterNot { it.isVideo }
            GalleryFilter.VIDEOS -> mediaPosts.filter { it.isVideo }
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BetterBoardColors.BgCanvas)
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .height(56.dp)
                .padding(horizontal = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(
                onClick = onClose,
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "Close media gallery",
                    tint = BetterBoardColors.TextSecondary,
                )
            }

            Column(modifier = Modifier.weight(1f).padding(horizontal = 4.dp)) {
                Text(
                    text = "Thread media",
                    fontSize = 15.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                )
                Text(
                    text = "${visiblePosts.size} items",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.5.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
            }
        }

        if (videoCount > 0) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 12.dp)
                    .padding(bottom = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                GalleryFilterChip(
                    label = "All (${mediaPosts.size})",
                    selected = filter == GalleryFilter.ALL,
                    onClick = { filter = GalleryFilter.ALL },
                )
                GalleryFilterChip(
                    label = "Images ($imageCount)",
                    selected = filter == GalleryFilter.IMAGES,
                    onClick = { filter = GalleryFilter.IMAGES },
                )
                GalleryFilterChip(
                    label = "Videos ($videoCount)",
                    selected = filter == GalleryFilter.VIDEOS,
                    onClick = { filter = GalleryFilter.VIDEOS },
                )
            }
        }

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        if (visiblePosts.isEmpty()) {
            Box(
                modifier = Modifier.weight(1f).fillMaxWidth(),
                contentAlignment = Alignment.Center,
            ) {
                Text(
                    text = "No media in this filter",
                    fontSize = 14.sp,
                    color = BetterBoardColors.TextMuted,
                )
            }
        } else {
            LazyVerticalGrid(
                columns = GridCells.Adaptive(minSize = 148.dp),
                modifier = Modifier.weight(1f).fillMaxWidth(),
                contentPadding = PaddingValues(12.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                items(visiblePosts, key = { it.no }) { post ->
                    MediaGalleryCard(
                        board = board,
                        post = post,
                        sfwMode = sfwMode,
                        onOpenMedia = { onSelectMedia(post.no) },
                        onJumpToPost = {
                            onClose()
                            onJumpToPost(post.no)
                        },
                    )
                }
            }
        }
    }
}

@Composable
private fun GalleryFilterChip(
    label: String,
    selected: Boolean,
    onClick: () -> Unit,
) {
    val shape = RoundedCornerShape(8.dp)
    Box(
        modifier = Modifier
            .heightIn(min = 36.dp)
            .clip(shape)
            .background(if (selected) BetterBoardColors.SlateAnchor else BetterBoardColors.BgSurface)
            .border(
                width = 1.dp,
                color = if (selected) BetterBoardColors.BorderStrong else BetterBoardColors.BorderSubtle,
                shape = shape,
            )
            .clickable(onClick = onClick)
            .padding(horizontal = 12.dp),
        contentAlignment = Alignment.Center,
    ) {
        Text(
            text = label,
            style = BetterBoardTypography.MonoTabular.copy(
                fontSize = 12.sp,
                fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                color = if (selected) BetterBoardColors.TextPrimary else BetterBoardColors.TextSecondary,
            ),
        )
    }
}

@Composable
private fun MediaGalleryCard(
    board: String,
    post: RawPost,
    sfwMode: Boolean,
    onOpenMedia: () -> Unit,
    onJumpToPost: () -> Unit,
) {
    val tim = post.tim ?: return
    val ext = post.ext ?: return
    val shape = RoundedCornerShape(10.dp)
    val thumbUrl = remember(board, tim) { getThumbnailUrl(board, tim) }
    val meta = remember(post.w, post.h, post.fsize) {
        buildList {
            if (post.w != null && post.h != null) add("${post.w}×${post.h}")
            val size = formatFileSize(post.fsize)
            if (size.isNotEmpty()) add(size)
        }.joinToString(" · ")
    }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(BetterBoardColors.BgSurface)
            .border(1.dp, BetterBoardColors.BorderSubtle, shape),
    ) {
        SfwThumbnail(
            imageUrl = thumbUrl,
            contentDescription = "${post.filename.orEmpty()}$ext",
            sfwMode = sfwMode,
            cornerRadius = 0.dp,
            showBorder = false,
            onRevealedClick = onOpenMedia,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(4f / 3f),
            overlayContent = if (post.isVideo) {
                {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(6.dp),
                        contentAlignment = Alignment.BottomEnd,
                    ) {
                        Row(
                            modifier = Modifier
                                .clip(RoundedCornerShape(4.dp))
                                .background(BetterBoardColors.BadgeDarkScrim)
                                .padding(horizontal = 5.dp, vertical = 2.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(3.dp),
                        ) {
                            Icon(
                                imageVector = Icons.Outlined.Movie,
                                contentDescription = null,
                                tint = BetterBoardColors.TextPrimary,
                                modifier = Modifier.size(11.dp),
                            )
                            Text(
                                text = ext.removePrefix("."),
                                style = BetterBoardTypography.MonoTabular.copy(
                                    fontSize = 10.5.sp,
                                    color = BetterBoardColors.TextPrimary,
                                ),
                            )
                        }
                    }
                }
            } else {
                null
            },
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 8.dp, vertical = 7.dp),
        ) {
            Text(
                text = "${post.filename.orEmpty()}$ext",
                fontSize = 12.sp,
                color = BetterBoardColors.TextPrimary,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis,
            )
            if (meta.isNotEmpty()) {
                Spacer(modifier = Modifier.height(2.dp))
                Text(
                    text = meta,
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 10.5.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
            Spacer(modifier = Modifier.height(4.dp))
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 34.dp)
                    .clip(RoundedCornerShape(6.dp))
                    .background(BetterBoardColors.BgRaised)
                    .clickable(onClick = onJumpToPost)
                    .padding(horizontal = 8.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.SubdirectoryArrowRight,
                    contentDescription = null,
                    tint = BetterBoardColors.TextMuted,
                    modifier = Modifier.size(13.dp),
                )
                Text(
                    text = "#${post.no}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.5.sp,
                        color = BetterBoardColors.TextSecondary,
                    ),
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}
