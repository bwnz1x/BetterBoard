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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.grid.GridCells
import androidx.compose.foundation.lazy.grid.LazyVerticalGrid
import androidx.compose.foundation.lazy.grid.items
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.GridView
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Menu
import androidx.compose.material.icons.outlined.PushPin
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material.icons.outlined.ViewAgenda
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Switch
import androidx.compose.material3.SwitchDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.pulltorefresh.PullToRefreshBox
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.betterboard.app.data.api.getThumbnailUrl
import org.betterboard.app.data.model.CatalogSort
import org.betterboard.app.data.model.CatalogViewMode
import org.betterboard.app.data.model.LoadState
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.parser.decodeHtmlEntities
import org.betterboard.app.data.parser.filterAndSortCatalog
import org.betterboard.app.data.parser.formatRelativeTime
import org.betterboard.app.data.parser.stripHtmlToPlainText
import org.betterboard.app.ui.CatalogUiState
import org.betterboard.app.ui.components.SfwThumbnail
import org.betterboard.app.ui.theme.BetterBoardColors
import org.betterboard.app.ui.theme.BetterBoardTypography

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun CatalogScreen(
    boardTitle: String,
    state: CatalogUiState,
    viewMode: CatalogViewMode,
    sfwMode: Boolean,
    onOpenDrawer: () -> Unit,
    onSelectThread: (Long) -> Unit,
    onRefresh: () -> Unit,
    onQueryChange: (String) -> Unit,
    onSortChange: (CatalogSort) -> Unit,
    onToggleViewMode: () -> Unit,
    onToggleSfw: () -> Unit,
) {
    var searchOpen by rememberSaveable(state.board) { mutableStateOf(state.query.isNotEmpty()) }
    var filterSheetOpen by rememberSaveable { mutableStateOf(false) }

    val threads = (state.loadState as? LoadState.Content)?.data.orEmpty()
    val isRefreshing = (state.loadState as? LoadState.Content)?.isRefreshing == true
    val filteredThreads = remember(threads, state.query, state.sort) {
        filterAndSortCatalog(threads, state.query, state.sort)
    }

    Column(
        modifier = Modifier
            .fillMaxSize()
            .background(BetterBoardColors.BgCanvas)
            .statusBarsPadding(),
    ) {
        CatalogTopBar(
            board = state.board,
            boardTitle = boardTitle,
            threadCount = if (state.loadState is LoadState.Content) filteredThreads.size else null,
            viewMode = viewMode,
            searchOpen = searchOpen,
            query = state.query,
            hasActiveOptions = state.sort != CatalogSort.BUMP || sfwMode,
            onOpenDrawer = onOpenDrawer,
            onOpenSearch = { searchOpen = true },
            onCloseSearch = {
                searchOpen = false
                if (state.query.isNotEmpty()) onQueryChange("")
            },
            onQueryChange = onQueryChange,
            onToggleViewMode = onToggleViewMode,
            onOpenFilterSheet = { filterSheetOpen = true },
        )

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
            when (val load = state.loadState) {
                is LoadState.Loading -> {
                    CatalogSkeleton()
                }

                is LoadState.Error -> {
                    CatalogErrorCard(
                        board = state.board,
                        message = load.message,
                        onRetry = onRefresh,
                    )
                }

                is LoadState.Content -> {
                    PullToRefreshBox(
                        isRefreshing = isRefreshing,
                        onRefresh = onRefresh,
                        modifier = Modifier.fillMaxSize(),
                    ) {
                        if (filteredThreads.isEmpty()) {
                            Box(
                                modifier = Modifier.fillMaxSize(),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = "No matching threads",
                                    fontSize = 14.sp,
                                    color = BetterBoardColors.TextMuted,
                                )
                            }
                        } else if (viewMode == CatalogViewMode.FEED) {
                            LazyColumn(
                                modifier = Modifier.fillMaxSize(),
                                contentPadding = PaddingValues(bottom = 24.dp),
                            ) {
                                items(filteredThreads, key = { it.no }) { thread ->
                                    CatalogFeedRow(
                                        board = state.board,
                                        thread = thread,
                                        sfwMode = sfwMode,
                                        onClick = { onSelectThread(thread.no) },
                                    )
                                    HorizontalDivider(
                                        thickness = 1.dp,
                                        color = BetterBoardColors.BorderSubtle,
                                        modifier = Modifier.padding(horizontal = 14.dp),
                                    )
                                }
                            }
                        } else {
                            LazyVerticalGrid(
                                columns = GridCells.Fixed(2),
                                modifier = Modifier.fillMaxSize(),
                                contentPadding = PaddingValues(
                                    start = 12.dp,
                                    end = 12.dp,
                                    top = 12.dp,
                                    bottom = 24.dp,
                                ),
                                horizontalArrangement = Arrangement.spacedBy(10.dp),
                                verticalArrangement = Arrangement.spacedBy(10.dp),
                            ) {
                                items(filteredThreads, key = { it.no }) { thread ->
                                    CatalogGridCard(
                                        board = state.board,
                                        thread = thread,
                                        sfwMode = sfwMode,
                                        onClick = { onSelectThread(thread.no) },
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (filterSheetOpen) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { filterSheetOpen = false },
            sheetState = sheetState,
            containerColor = BetterBoardColors.BgSurface,
            contentColor = BetterBoardColors.TextPrimary,
            dragHandle = null,
        ) {
            CatalogOptionsSheet(
                sort = state.sort,
                sfwMode = sfwMode,
                onSelectSort = {
                    onSortChange(it)
                    filterSheetOpen = false
                },
                onToggleSfw = onToggleSfw,
            )
        }
    }
}

@Composable
private fun CatalogTopBar(
    board: String,
    boardTitle: String,
    threadCount: Int?,
    viewMode: CatalogViewMode,
    searchOpen: Boolean,
    query: String,
    hasActiveOptions: Boolean,
    onOpenDrawer: () -> Unit,
    onOpenSearch: () -> Unit,
    onCloseSearch: () -> Unit,
    onQueryChange: (String) -> Unit,
    onToggleViewMode: () -> Unit,
    onOpenFilterSheet: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(56.dp)
            .padding(horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        if (searchOpen) {
            val focusRequester = remember { FocusRequester() }
            LaunchedEffect(Unit) { focusRequester.requestFocus() }

            IconButton(
                onClick = onCloseSearch,
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "Close search",
                    tint = BetterBoardColors.TextSecondary,
                )
            }
            Box(
                modifier = Modifier.weight(1f),
                contentAlignment = Alignment.CenterStart,
            ) {
                if (query.isEmpty()) {
                    Text(
                        text = "Filter /$board/ catalog...",
                        fontSize = 15.sp,
                        color = BetterBoardColors.TextMuted,
                    )
                }
                BasicTextField(
                    value = query,
                    onValueChange = onQueryChange,
                    singleLine = true,
                    textStyle = TextStyle(
                        fontSize = 15.sp,
                        color = BetterBoardColors.TextPrimary,
                    ),
                    cursorBrush = SolidColor(BetterBoardColors.Accent),
                    modifier = Modifier
                        .fillMaxWidth()
                        .focusRequester(focusRequester),
                )
            }
            if (query.isNotEmpty()) {
                IconButton(
                    onClick = { onQueryChange("") },
                    modifier = Modifier.size(48.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = "Clear filter",
                        tint = BetterBoardColors.TextMuted,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        } else {
            IconButton(
                onClick = onOpenDrawer,
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Menu,
                    contentDescription = "Open boards menu",
                    tint = BetterBoardColors.TextSecondary,
                )
            }

            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(horizontal = 4.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Text(
                        text = "/$board/",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 15.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = BetterBoardColors.Accent,
                        ),
                    )
                    Text(
                        text = boardTitle,
                        fontSize = 15.sp,
                        fontWeight = FontWeight.Medium,
                        color = BetterBoardColors.TextPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )
                }
                if (threadCount != null) {
                    Text(
                        text = "$threadCount threads",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 11.5.sp,
                            color = BetterBoardColors.TextMuted,
                        ),
                    )
                }
            }

            IconButton(
                onClick = onOpenSearch,
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Search,
                    contentDescription = "Search catalog",
                    tint = BetterBoardColors.TextSecondary,
                    modifier = Modifier.size(21.dp),
                )
            }

            IconButton(
                onClick = onToggleViewMode,
                modifier = Modifier.size(48.dp),
            ) {
                Icon(
                    imageVector = if (viewMode == CatalogViewMode.FEED) {
                        Icons.Outlined.GridView
                    } else {
                        Icons.Outlined.ViewAgenda
                    },
                    contentDescription = if (viewMode == CatalogViewMode.FEED) {
                        "Switch to grid view"
                    } else {
                        "Switch to feed view"
                    },
                    tint = BetterBoardColors.TextSecondary,
                    modifier = Modifier.size(21.dp),
                )
            }

            IconButton(
                onClick = onOpenFilterSheet,
                modifier = Modifier.size(48.dp),
            ) {
                Box {
                    Icon(
                        imageVector = Icons.Outlined.Tune,
                        contentDescription = "Sort and display options",
                        tint = if (hasActiveOptions) BetterBoardColors.Accent else BetterBoardColors.TextSecondary,
                        modifier = Modifier.size(21.dp),
                    )
                    if (hasActiveOptions) {
                        Box(
                            modifier = Modifier
                                .align(Alignment.TopEnd)
                                .size(6.dp)
                                .clip(CircleShape)
                                .background(BetterBoardColors.Accent),
                        )
                    }
                }
            }
        }
    }
}

@Composable
private fun CatalogFeedRow(
    board: String,
    thread: RawPost,
    sfwMode: Boolean,
    onClick: () -> Unit,
) {
    val subject = remember(thread.sub) { thread.sub?.let(::decodeHtmlEntities).orEmpty() }
    val snippet = remember(thread.com) { stripHtmlToPlainText(thread.com).replace(Regex("\\s+"), " ") }
    val thumbUrl = remember(board, thread.tim) { thread.tim?.let { getThumbnailUrl(board, it) } }

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clickable(onClick = onClick)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(12.dp),
        verticalAlignment = Alignment.Top,
    ) {
        SfwThumbnail(
            imageUrl = thumbUrl,
            contentDescription = subject.ifEmpty { "Thread #${thread.no}" },
            sfwMode = sfwMode,
            cornerRadius = 8.dp,
            onRevealedClick = onClick,
            modifier = Modifier.size(84.dp),
        )

        Column(
            modifier = Modifier.weight(1f),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Text(
                    text = thread.name?.takeIf { it.isNotBlank() } ?: "Anonymous",
                    fontSize = 12.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextSecondary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
                Text(text = "·", fontSize = 12.sp, color = BetterBoardColors.TextMuted)
                Text(
                    text = formatRelativeTime(thread.time),
                    fontSize = 12.sp,
                    color = BetterBoardColors.TextMuted,
                )
                Text(
                    text = "#${thread.no}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.5.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                    maxLines = 1,
                )
                if (thread.isSticky) {
                    StickyBadge()
                }
            }

            if (subject.isNotEmpty()) {
                Text(
                    text = subject,
                    fontSize = 15.sp,
                    lineHeight = 20.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            if (snippet.isNotEmpty() || subject.isEmpty()) {
                Text(
                    text = snippet.ifEmpty { "No comment text" },
                    fontSize = 13.5.sp,
                    lineHeight = 19.sp,
                    color = BetterBoardColors.TextSecondary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            Spacer(modifier = Modifier.height(2.dp))

            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(14.dp),
            ) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.ChatBubbleOutline,
                        contentDescription = null,
                        tint = BetterBoardColors.TextMuted,
                        modifier = Modifier.size(13.dp),
                    )
                    Text(
                        text = "${thread.replies ?: 0} replies",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 12.sp,
                            color = BetterBoardColors.TextMuted,
                        ),
                    )
                }
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Image,
                        contentDescription = null,
                        tint = BetterBoardColors.TextMuted,
                        modifier = Modifier.size(13.dp),
                    )
                    Text(
                        text = "${thread.images ?: 0} media",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 12.sp,
                            color = BetterBoardColors.TextMuted,
                        ),
                    )
                }
            }
        }
    }
}

@Composable
private fun CatalogGridCard(
    board: String,
    thread: RawPost,
    sfwMode: Boolean,
    onClick: () -> Unit,
) {
    val subject = remember(thread.sub) { thread.sub?.let(::decodeHtmlEntities).orEmpty() }
    val snippet = remember(thread.com) { stripHtmlToPlainText(thread.com).replace(Regex("\\s+"), " ") }
    val thumbUrl = remember(board, thread.tim) { thread.tim?.let { getThumbnailUrl(board, it) } }
    val shape = RoundedCornerShape(10.dp)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(BetterBoardColors.BgSurface)
            .border(1.dp, BetterBoardColors.BorderSubtle, shape)
            .clickable(onClick = onClick),
    ) {
        SfwThumbnail(
            imageUrl = thumbUrl,
            contentDescription = subject.ifEmpty { "Thread #${thread.no}" },
            sfwMode = sfwMode,
            cornerRadius = 0.dp,
            showBorder = false,
            onRevealedClick = onClick,
            modifier = Modifier
                .fillMaxWidth()
                .aspectRatio(4f / 3f),
            overlayContent = if (thread.isSticky) {
                {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(6.dp),
                        contentAlignment = Alignment.TopStart,
                    ) {
                        StickyBadge(darkScrim = true)
                    }
                }
            } else {
                null
            },
        )

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(10.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "R ${thread.replies ?: 0}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.5.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
                Text(
                    text = "I ${thread.images ?: 0}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.5.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
                Spacer(modifier = Modifier.weight(1f))
                Text(
                    text = formatRelativeTime(thread.time),
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
            }

            if (subject.isNotEmpty()) {
                Text(
                    text = subject,
                    fontSize = 13.5.sp,
                    lineHeight = 18.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                    maxLines = 2,
                    overflow = TextOverflow.Ellipsis,
                )
            }

            if (snippet.isNotEmpty()) {
                Text(
                    text = snippet,
                    fontSize = 12.5.sp,
                    lineHeight = 17.sp,
                    color = BetterBoardColors.TextSecondary,
                    maxLines = 3,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }
    }
}

@Composable
private fun StickyBadge(darkScrim: Boolean = false) {
    Row(
        modifier = Modifier
            .clip(RoundedCornerShape(4.dp))
            .background(if (darkScrim) BetterBoardColors.BadgeDarkScrim else BetterBoardColors.SlateAnchor)
            .padding(horizontal = 5.dp, vertical = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(3.dp),
    ) {
        Icon(
            imageVector = Icons.Outlined.PushPin,
            contentDescription = null,
            tint = BetterBoardColors.Accent,
            modifier = Modifier.size(11.dp),
        )
        Text(
            text = "Sticky",
            fontSize = 10.5.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.Accent,
        )
    }
}

@Composable
private fun CatalogOptionsSheet(
    sort: CatalogSort,
    sfwMode: Boolean,
    onSelectSort: (CatalogSort) -> Unit,
    onToggleSfw: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(vertical = 12.dp),
    ) {
        Text(
            text = "Sort catalog",
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.TextMuted,
            modifier = Modifier.padding(horizontal = 18.dp, vertical = 6.dp),
        )

        val options = listOf(
            CatalogSort.BUMP to "Bump order",
            CatalogSort.REPLIES to "Most replies",
            CatalogSort.NEWEST to "Newest threads",
            CatalogSort.IMAGES to "Most media",
        )
        for ((option, label) in options) {
            val selected = sort == option
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
                    .clickable { onSelectSort(option) }
                    .padding(horizontal = 18.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
            ) {
                Text(
                    text = label,
                    fontSize = 14.5.sp,
                    fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
                    color = if (selected) BetterBoardColors.Accent else BetterBoardColors.TextPrimary,
                )
                if (selected) {
                    Icon(
                        imageVector = Icons.Outlined.Check,
                        contentDescription = null,
                        tint = BetterBoardColors.Accent,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
        }

        HorizontalDivider(
            thickness = 1.dp,
            color = BetterBoardColors.BorderSubtle,
            modifier = Modifier.padding(vertical = 8.dp),
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 56.dp)
                .clickable(onClick = onToggleSfw)
                .padding(horizontal = 18.dp, vertical = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "SFW blur mode",
                    fontSize = 14.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                )
                Text(
                    text = "Blur thumbnails until tapped",
                    fontSize = 12.5.sp,
                    color = BetterBoardColors.TextMuted,
                )
            }
            Switch(
                checked = sfwMode,
                onCheckedChange = { onToggleSfw() },
                colors = SwitchDefaults.colors(
                    checkedThumbColor = BetterBoardColors.AccentInk,
                    checkedTrackColor = BetterBoardColors.Accent,
                    uncheckedThumbColor = BetterBoardColors.TextSecondary,
                    uncheckedTrackColor = BetterBoardColors.BgRaised,
                    uncheckedBorderColor = BetterBoardColors.BorderStrong,
                ),
            )
        }
    }
}

@Composable
private fun CatalogSkeleton() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(horizontal = 14.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        repeat(6) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(92.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(BetterBoardColors.BgSurface)
                    .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(10.dp)),
            )
        }
    }
}

@Composable
private fun CatalogErrorCard(
    board: String,
    message: String,
    onRetry: () -> Unit,
) {
    Box(
        modifier = Modifier
            .fillMaxSize()
            .padding(16.dp),
        contentAlignment = Alignment.TopCenter,
    ) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(12.dp))
                .background(BetterBoardColors.BgSurface)
                .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(12.dp))
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Text(
                text = "Could not load /$board/ catalog",
                fontSize = 15.sp,
                fontWeight = FontWeight.Medium,
                color = BetterBoardColors.TextPrimary,
            )
            Text(
                text = message,
                fontSize = 13.sp,
                color = BetterBoardColors.TextSecondary,
            )
            Spacer(modifier = Modifier.height(4.dp))
            Row(
                modifier = Modifier
                    .heightIn(min = 44.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BetterBoardColors.SlateAnchor)
                    .clickable(onClick = onRetry)
                    .padding(horizontal = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Refresh,
                    contentDescription = null,
                    tint = BetterBoardColors.TextPrimary,
                    modifier = Modifier.size(16.dp),
                )
                Text(
                    text = "Retry",
                    fontSize = 13.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                )
            }
        }
    }
}
