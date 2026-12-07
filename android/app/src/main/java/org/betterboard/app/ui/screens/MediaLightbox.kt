package org.betterboard.app.ui.screens

import android.content.Intent
import android.net.Uri
import android.view.ViewGroup
import androidx.annotation.OptIn
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroidSize
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.OpenInBrowser
import androidx.compose.material.icons.outlined.SubdirectoryArrowRight
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.input.pointer.positionChanged
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.common.util.UnstableApi
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.ui.PlayerView
import coil.compose.AsyncImage
import coil.compose.AsyncImagePainter
import kotlinx.coroutines.launch
import okhttp3.OkHttpClient
import org.betterboard.app.data.api.getFullMediaUrl
import org.betterboard.app.data.api.getThumbnailUrl
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.parser.formatFileSize
import org.betterboard.app.ui.theme.BetterBoardColors
import org.betterboard.app.ui.theme.BetterBoardTypography
import kotlin.math.abs

@Composable
fun MediaLightboxOverlay(
    board: String,
    mediaPosts: List<RawPost>,
    initialPostNo: Long,
    mediaOkHttpClient: OkHttpClient,
    onJumpToPost: (Long) -> Unit,
    onClose: () -> Unit,
) {
    if (mediaPosts.isEmpty()) return

    val initialIndex = remember(mediaPosts, initialPostNo) {
        mediaPosts.indexOfFirst { it.no == initialPostNo }.coerceAtLeast(0)
    }
    val pagerState = rememberPagerState(initialPage = initialIndex, pageCount = { mediaPosts.size })
    val stripState = rememberLazyListState()
    val scope = rememberCoroutineScope()
    val context = LocalContext.current

    val currentPost = mediaPosts[pagerState.currentPage.coerceIn(0, mediaPosts.lastIndex)]
    val currentUrl = remember(board, currentPost.tim, currentPost.ext) {
        val tim = currentPost.tim
        val ext = currentPost.ext
        if (tim != null && ext != null) getFullMediaUrl(board, tim, ext) else null
    }
    val currentMeta = remember(currentPost.w, currentPost.h, currentPost.fsize) {
        buildList {
            if (currentPost.w != null && currentPost.h != null) add("${currentPost.w}×${currentPost.h}")
            val size = formatFileSize(currentPost.fsize)
            if (size.isNotEmpty()) add(size)
        }.joinToString(" · ")
    }

    LaunchedEffect(pagerState.currentPage) {
        if (mediaPosts.size > 1) {
            stripState.animateScrollToItem(
                index = (pagerState.currentPage - 2).coerceAtLeast(0),
            )
        }
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(Color(0xFF0A0C12))
            .statusBarsPadding()
            .navigationBarsPadding(),
    ) {
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .background(BetterBoardColors.BgSidebar)
                .height(56.dp)
                .padding(horizontal = 4.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            IconButton(
                onClick = onClose,
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "Close media viewer",
                    tint = BetterBoardColors.TextPrimary,
                )
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 4.dp),
            ) {
                Text(
                    text = "${currentPost.filename.orEmpty()}${currentPost.ext.orEmpty()}",
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Row(
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "${pagerState.currentPage + 1} / ${mediaPosts.size}",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 11.5.sp,
                            color = BetterBoardColors.Accent,
                        ),
                    )
                    if (currentMeta.isNotEmpty()) {
                        Text(
                            text = currentMeta,
                            style = BetterBoardTypography.MonoTabular.copy(
                                fontSize = 11.5.sp,
                                color = BetterBoardColors.TextMuted,
                            ),
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }

            IconButton(
                onClick = {
                    onClose()
                    onJumpToPost(currentPost.no)
                },
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.SubdirectoryArrowRight,
                    contentDescription = "Jump to post #${currentPost.no}",
                    tint = BetterBoardColors.TextSecondary,
                    modifier = Modifier.size(20.dp),
                )
            }

            if (currentUrl != null) {
                IconButton(
                    onClick = {
                        runCatching {
                            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(currentUrl)))
                        }
                    },
                    modifier = Modifier.size(48.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.OpenInBrowser,
                        contentDescription = "Open media in browser",
                        tint = BetterBoardColors.TextSecondary,
                        modifier = Modifier.size(20.dp),
                    )
                }
            }
        }

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        HorizontalPager(
            state = pagerState,
            modifier = Modifier.weight(1f).fillMaxWidth(),
            key = { page -> mediaPosts[page].no },
        ) { page ->
            val post = mediaPosts[page]
            val tim = post.tim
            val ext = post.ext
            if (tim == null || ext == null) {
                Box(modifier = Modifier.fillMaxSize())
            } else {
                val url = remember(board, tim, ext) { getFullMediaUrl(board, tim, ext) }
                val isActivePage = pagerState.currentPage == page
                if (post.isVideo) {
                    LightboxVideoPage(
                        url = url,
                        isActive = isActivePage,
                        mediaOkHttpClient = mediaOkHttpClient,
                    )
                } else {
                    LightboxImagePage(
                        url = url,
                        contentDescription = "${post.filename.orEmpty()}$ext",
                        isActive = isActivePage,
                    )
                }
            }
        }

        if (mediaPosts.size > 1) {
            HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)
            LazyRow(
                state = stripState,
                modifier = Modifier
                    .fillMaxWidth()
                    .background(BetterBoardColors.BgSidebar),
                contentPadding = PaddingValues(horizontal = 12.dp, vertical = 10.dp),
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                itemsIndexed(mediaPosts, key = { _, p -> p.no }) { idx, post ->
                    val tim = post.tim ?: return@itemsIndexed
                    val selected = idx == pagerState.currentPage
                    val thumbUrl = remember(board, tim) { getThumbnailUrl(board, tim) }
                    val shape = RoundedCornerShape(8.dp)
                    Box(
                        modifier = Modifier
                            .size(52.dp)
                            .clip(shape)
                            .background(BetterBoardColors.BgCanvas)
                            .border(
                                width = if (selected) 2.dp else 1.dp,
                                color = if (selected) BetterBoardColors.Accent else BetterBoardColors.BorderSubtle,
                                shape = shape,
                            )
                            .alpha(if (selected) 1f else 0.6f)
                            .clickable {
                                scope.launch { pagerState.animateScrollToPage(idx) }
                            },
                    ) {
                        AsyncImage(
                            model = thumbUrl,
                            contentDescription = null,
                            contentScale = ContentScale.Crop,
                            modifier = Modifier.fillMaxSize(),
                        )
                        if (post.isVideo) {
                            Icon(
                                imageVector = Icons.Outlined.Movie,
                                contentDescription = null,
                                tint = BetterBoardColors.TextPrimary,
                                modifier = Modifier
                                    .align(Alignment.BottomEnd)
                                    .padding(3.dp)
                                    .background(BetterBoardColors.BadgeDarkScrim, RoundedCornerShape(3.dp))
                                    .padding(2.dp)
                                    .size(11.dp),
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun LightboxImagePage(
    url: String,
    contentDescription: String,
    isActive: Boolean,
) {
    var scale by remember(url) { mutableFloatStateOf(1f) }
    var offset by remember(url) { mutableStateOf(Offset.Zero) }
    var containerSize by remember { mutableStateOf(IntSize.Zero) }
    var isLoading by remember(url) { mutableStateOf(true) }
    var loadError by remember(url) { mutableStateOf(false) }

    LaunchedEffect(isActive) {
        if (!isActive && scale != 1f) {
            scale = 1f
            offset = Offset.Zero
        }
    }

    fun clampOffset(candidate: Offset, currentScale: Float): Offset {
        if (currentScale <= 1f || containerSize == IntSize.Zero) return Offset.Zero
        val maxX = (containerSize.width * (currentScale - 1f)) / 2f
        val maxY = (containerSize.height * (currentScale - 1f)) / 2f
        return Offset(
            x = candidate.x.coerceIn(-maxX, maxX),
            y = candidate.y.coerceIn(-maxY, maxY),
        )
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .onSizeChanged { containerSize = it }
            .pointerInput(url) {
                detectTapGestures(
                    onDoubleTap = { tapOffset ->
                        if (scale > 1.05f) {
                            scale = 1f
                            offset = Offset.Zero
                        } else {
                            val targetScale = 2.5f
                            val centerX = containerSize.width / 2f
                            val centerY = containerSize.height / 2f
                            val delta = Offset(
                                x = (centerX - tapOffset.x) * (targetScale - 1f),
                                y = (centerY - tapOffset.y) * (targetScale - 1f),
                            )
                            scale = targetScale
                            offset = clampOffset(delta, targetScale)
                        }
                    },
                )
            }
            .pointerInput(url) {
                awaitEachGesture {
                    awaitFirstDown(requireUnconsumed = false)
                    var zoom = 1f
                    var pan = Offset.Zero
                    var pastTouchSlop = false
                    val touchSlop = viewConfiguration.touchSlop

                    do {
                        val event = awaitPointerEvent()
                        val canceled = event.changes.any { it.isConsumed }
                        if (!canceled) {
                            val zoomChange = event.calculateZoom()
                            val panChange = event.calculatePan()
                            val pointerCount = event.changes.count { it.pressed }

                            if (!pastTouchSlop) {
                                zoom *= zoomChange
                                pan += panChange
                                val centroidSize = event.calculateCentroidSize(useCurrent = false)
                                val zoomMotion = abs(1f - zoom) * centroidSize
                                val panMotion = pan.getDistance()
                                if (pointerCount > 1 || zoomMotion > touchSlop || (scale > 1.01f && panMotion > touchSlop)) {
                                    pastTouchSlop = true
                                }
                            }

                            if (pastTouchSlop) {
                                if (pointerCount > 1 || scale > 1.01f) {
                                    val newScale = (scale * zoomChange).coerceIn(1f, 5f)
                                    val newOffset = if (newScale > 1.01f) {
                                        clampOffset(offset + panChange, newScale)
                                    } else {
                                        Offset.Zero
                                    }
                                    scale = newScale
                                    offset = newOffset
                                    event.changes.forEach { change ->
                                        if (change.positionChanged()) change.consume()
                                    }
                                }
                            }
                        }
                    } while (!canceled && event.changes.any { it.pressed })
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        AsyncImage(
            model = url,
            contentDescription = contentDescription,
            contentScale = ContentScale.Fit,
            onState = { state ->
                isLoading = state is AsyncImagePainter.State.Loading
                loadError = state is AsyncImagePainter.State.Error
            },
            modifier = Modifier
                .fillMaxSize()
                .graphicsLayer {
                    scaleX = scale
                    scaleY = scale
                    translationX = offset.x
                    translationY = offset.y
                },
        )

        if (isLoading) {
            CircularProgressIndicator(
                color = BetterBoardColors.Accent,
                trackColor = BetterBoardColors.SlateRail,
                strokeWidth = 2.dp,
                modifier = Modifier.size(32.dp),
            )
        } else if (loadError) {
            Text(
                text = "Could not load image",
                fontSize = 14.sp,
                color = BetterBoardColors.TextMuted,
            )
        }
    }
}

@OptIn(UnstableApi::class)
@Composable
private fun LightboxVideoPage(
    url: String,
    isActive: Boolean,
    mediaOkHttpClient: OkHttpClient,
) {
    val context = LocalContext.current
    val player = remember(url) {
        val dataSourceFactory = OkHttpDataSource.Factory(mediaOkHttpClient)
        ExoPlayer.Builder(context)
            .setMediaSourceFactory(DefaultMediaSourceFactory(dataSourceFactory))
            .build()
            .apply {
                repeatMode = Player.REPEAT_MODE_ONE
                setMediaItem(MediaItem.fromUri(url))
                prepare()
            }
    }

    LaunchedEffect(isActive, player) {
        player.playWhenReady = isActive
        if (!isActive) player.pause()
    }

    DisposableEffect(player) {
        onDispose {
            player.release()
        }
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(Color.Black),
        contentAlignment = Alignment.Center,
    ) {
        AndroidView(
            factory = { ctx ->
                PlayerView(ctx).apply {
                    layoutParams = ViewGroup.LayoutParams(
                        ViewGroup.LayoutParams.MATCH_PARENT,
                        ViewGroup.LayoutParams.MATCH_PARENT,
                    )
                    useController = true
                    setShowBuffering(PlayerView.SHOW_BUFFERING_WHEN_PLAYING)
                    this.player = player
                }
            },
            update = { view ->
                if (view.player !== player) {
                    view.player = player
                }
            },
            modifier = Modifier.fillMaxSize(),
        )
    }
}
