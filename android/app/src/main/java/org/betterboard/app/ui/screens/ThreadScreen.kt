package org.betterboard.app.ui.screens

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import androidx.activity.compose.BackHandler
import androidx.compose.animation.animateColorAsState
import androidx.compose.animation.core.tween
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.outlined.ArrowBack
import androidx.compose.material.icons.automirrored.outlined.FormatListBulleted
import androidx.compose.material.icons.outlined.AccountTree
import androidx.compose.material.icons.outlined.AddCircleOutline
import androidx.compose.material.icons.outlined.ArrowDownward
import androidx.compose.material.icons.outlined.BookmarkBorder
import androidx.compose.material.icons.outlined.ChatBubbleOutline
import androidx.compose.material.icons.outlined.Check
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.ContentCopy
import androidx.compose.material.icons.outlined.Group
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.Movie
import androidx.compose.material.icons.outlined.OpenInBrowser
import androidx.compose.material.icons.outlined.PhotoLibrary
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.outlined.SubdirectoryArrowRight
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material.icons.outlined.UnfoldLess
import androidx.compose.material.icons.outlined.UnfoldMore
import androidx.compose.material.icons.outlined.VisibilityOff
import androidx.compose.material.icons.rounded.Bookmark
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
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import kotlinx.coroutines.delay
import okhttp3.OkHttpClient
import org.betterboard.app.data.api.getExternalThreadUrl
import org.betterboard.app.data.api.getThumbnailUrl
import org.betterboard.app.data.model.LoadState
import org.betterboard.app.data.model.RawPost
import org.betterboard.app.data.model.ThreadFilterState
import org.betterboard.app.data.model.ThreadLayout
import org.betterboard.app.data.model.ThreadNode
import org.betterboard.app.data.model.ThreadSort
import org.betterboard.app.data.model.ThreadTree
import org.betterboard.app.data.parser.collectAllReplies
import org.betterboard.app.data.parser.countPosterPosts
import org.betterboard.app.data.parser.decodeHtmlEntities
import org.betterboard.app.data.parser.formatFileSize
import org.betterboard.app.data.parser.formatRelativeTime
import org.betterboard.app.data.parser.isFilterActive
import org.betterboard.app.data.parser.nodeMatchesFilter
import org.betterboard.app.data.parser.sortFlatReplies
import org.betterboard.app.data.parser.sortTopLevelReplies
import org.betterboard.app.ui.ThreadUiState
import org.betterboard.app.ui.components.CommentBody
import org.betterboard.app.ui.components.SfwThumbnail
import org.betterboard.app.ui.theme.BetterBoardColors
import org.betterboard.app.ui.theme.BetterBoardTypography
import kotlin.math.abs

private const val MAX_VISUAL_DEPTH = 4

private val AVATAR_PALETTE = listOf(
    Color(0xFF3A4154),
    Color(0xFF384556),
    Color(0xFF413D54),
    Color(0xFF36464F),
    Color(0xFF46404D),
    Color(0xFF3C4749),
)

private fun posterTint(seed: String): Color {
    var h = 0
    for (ch in seed) {
        h = (h * 31 + ch.code)
    }
    return AVATAR_PALETTE[abs(h) % AVATAR_PALETTE.size]
}

private fun avatarLabel(post: RawPost): String = when {
    !post.id.isNullOrEmpty() -> post.id.take(2).uppercase()
    !post.name.isNullOrBlank() && post.name != "Anonymous" -> post.name.take(2).uppercase()
    else -> post.no.toString().takeLast(2)
}

private data class VisibleThreadRow(
    val node: ThreadNode,
    val railAncestors: List<Long>,
    val isCollapsed: Boolean,
    val hasChildren: Boolean,
)

private fun flattenThreadedTree(
    roots: List<ThreadNode>,
    collapsedSet: Set<Long>,
): List<VisibleThreadRow> {
    val rows = ArrayList<VisibleThreadRow>()
    fun walk(node: ThreadNode, ancestors: List<Long>) {
        val collapsed = collapsedSet.contains(node.post.no)
        val hasChildren = node.children.isNotEmpty()
        val visualDepth = minOf(node.depth, MAX_VISUAL_DEPTH)
        val railAncestors = if (visualDepth == 0) {
            emptyList()
        } else {
            ancestors.takeLast(visualDepth)
        }
        rows.add(
            VisibleThreadRow(
                node = node,
                railAncestors = railAncestors,
                isCollapsed = collapsed,
                hasChildren = hasChildren,
            ),
        )
        if (!collapsed && hasChildren) {
            val nextAncestors = ancestors + node.post.no
            for (child in node.children) {
                walk(child, nextAncestors)
            }
        }
    }
    for (root in roots) {
        walk(root, emptyList())
    }
    return rows
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ThreadScreen(
    state: ThreadUiState,
    layout: ThreadLayout,
    sfwMode: Boolean,
    isSaved: Boolean,
    mediaOkHttpClient: OkHttpClient,
    onBack: () -> Unit,
    onBackToCatalog: () -> Unit,
    onRefresh: () -> Unit,
    onToggleSave: () -> Unit,
    onChangeLayout: (ThreadLayout) -> Unit,
    onToggleAutoRefresh: () -> Unit,
    onToggleSfw: () -> Unit,
    onMarkUnreadRead: () -> Unit,
    onNavigateThread: (String, Long) -> Unit,
    onOverlayOpenChange: (Boolean) -> Unit = {},
) {
    val context = LocalContext.current
    val listState = rememberLazyListState()

    var sort by rememberSaveable(state.board, state.threadId) { mutableStateOf(ThreadSort.NEWEST) }
    var filter by remember(state.board, state.threadId) { mutableStateOf(ThreadFilterState()) }
    var collapsedSet by remember(state.board, state.threadId) { mutableStateOf(emptySet<Long>()) }
    var hiddenSet by remember(state.board, state.threadId) { mutableStateOf(emptySet<Long>()) }
    var copiedNo by remember(state.board, state.threadId) { mutableStateOf<Long?>(null) }
    var highlightedNo by remember(state.board, state.threadId) { mutableStateOf<Long?>(null) }
    var pendingScrollPostNo by remember(state.board, state.threadId) { mutableStateOf<Long?>(null) }
    var controlsSheetOpen by rememberSaveable(state.board, state.threadId) { mutableStateOf(false) }
    var quotePreviewStack by remember(state.board, state.threadId) { mutableStateOf(emptyList<Long>()) }
    var galleryOpen by rememberSaveable(state.board, state.threadId) { mutableStateOf(false) }
    var lightboxPostNo by rememberSaveable(state.board, state.threadId) { mutableStateOf<Long?>(null) }

    LaunchedEffect(galleryOpen, lightboxPostNo) {
        onOverlayOpenChange(galleryOpen || lightboxPostNo != null)
    }

    val tree = (state.loadState as? LoadState.Content)?.data
    val isRefreshing = (state.loadState as? LoadState.Content)?.isRefreshing == true
    val filtering = isFilterActive(filter)
    val effectiveFlat = layout == ThreadLayout.FLAT || filtering

    val visibleRows = remember(tree, effectiveFlat, filtering, filter, sort, collapsedSet) {
        if (tree == null) {
            emptyList()
        } else if (effectiveFlat) {
            val all = collectAllReplies(tree)
            val matched = if (filtering) all.filter { nodeMatchesFilter(it, filter) } else all
            sortFlatReplies(matched, sort).map { node ->
                VisibleThreadRow(
                    node = node,
                    railAncestors = emptyList(),
                    isCollapsed = false,
                    hasChildren = false,
                )
            }
        } else {
            val sortedRoots = sortTopLevelReplies(tree.topLevelReplies, sort)
            flattenThreadedTree(sortedRoots, collapsedSet)
        }
    }

    LaunchedEffect(copiedNo) {
        if (copiedNo != null) {
            delay(1400L)
            copiedNo = null
        }
    }

    LaunchedEffect(highlightedNo) {
        if (highlightedNo != null) {
            delay(1000L)
            highlightedNo = null
        }
    }

    LaunchedEffect(pendingScrollPostNo, visibleRows, filtering) {
        val targetNo = pendingScrollPostNo ?: return@LaunchedEffect
        val currentTree = tree ?: return@LaunchedEffect
        if (targetNo == currentTree.op.post.no) {
            listState.animateScrollToItem(0)
            highlightedNo = targetNo
            pendingScrollPostNo = null
            return@LaunchedEffect
        }
        val rowIdx = visibleRows.indexOfFirst { it.node.post.no == targetNo }
        if (rowIdx >= 0) {
            val headerCount = if (filtering) 2 else 1
            listState.animateScrollToItem(headerCount + rowIdx)
            highlightedNo = targetNo
            pendingScrollPostNo = null
        }
    }

    fun copyQuote(no: Long) {
        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
        clipboard?.setPrimaryClip(ClipData.newPlainText("quote", ">>$no"))
        copiedNo = no
    }

    fun openExternal(postNo: Long? = null) {
        val url = getExternalThreadUrl(state.board, state.threadId, postNo)
        runCatching {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(url)))
        }
    }

    fun toggleCollapse(no: Long) {
        collapsedSet = if (collapsedSet.contains(no)) collapsedSet - no else collapsedSet + no
    }

    fun toggleHide(no: Long) {
        hiddenSet = if (hiddenSet.contains(no)) hiddenSet - no else hiddenSet + no
    }

    fun togglePosterId(id: String) {
        filter = filter.copy(posterId = if (filter.posterId == id) null else id)
    }

    fun jumpToPost(postNo: Long) {
        val currentTree = tree ?: return
        quotePreviewStack = emptyList()
        if (hiddenSet.contains(postNo)) {
            hiddenSet = hiddenSet - postNo
        }
        if (filtering && postNo != currentTree.op.post.no) {
            val target = currentTree.byNo[postNo]
            if (target != null && !nodeMatchesFilter(target, filter)) {
                filter = ThreadFilterState()
            }
        }
        val toExpand = HashSet<Long>()
        var cur = currentTree.byNo[postNo]
        while (cur?.parentNo != null) {
            val parent = cur.parentNo!!
            toExpand.add(parent)
            cur = currentTree.byNo[parent]
        }
        if (toExpand.isNotEmpty()) {
            collapsedSet = collapsedSet - toExpand
        }
        pendingScrollPostNo = postNo
    }

    fun openQuotePreview(postNo: Long) {
        if (tree?.byNo?.containsKey(postNo) == true) {
            quotePreviewStack = listOf(postNo)
        }
    }

    val opSubject = remember(tree) {
        tree?.op?.post?.sub?.let(::decodeHtmlEntities).orEmpty()
    }
    val hasActiveControls = filtering || layout == ThreadLayout.FLAT || sort != ThreadSort.NEWEST || sfwMode

    BackHandler(enabled = galleryOpen) {
        galleryOpen = false
    }
    BackHandler(enabled = lightboxPostNo != null) {
        lightboxPostNo = null
    }

    Box(
        modifier = Modifier
            .fillMaxSize()
            .background(BetterBoardColors.BgCanvas),
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .statusBarsPadding(),
        ) {
            ThreadTopBar(
                board = state.board,
                threadId = state.threadId,
                subject = opSubject,
                archivedOrMissing = state.archivedOrMissing,
                autoRefresh = state.autoRefresh,
                secondsToRefresh = state.secondsToRefresh,
                isSaved = isSaved,
                mediaCount = tree?.mediaPosts?.size ?: 0,
                hasActiveControls = hasActiveControls,
                onBack = onBack,
                onToggleSave = onToggleSave,
                onOpenGallery = { galleryOpen = true },
                onOpenControls = { controlsSheetOpen = true },
            )

            HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

            Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                when (val load = state.loadState) {
                    is LoadState.Loading -> {
                        ThreadSkeleton()
                    }

                    is LoadState.Error -> {
                        ThreadErrorCard(
                            board = state.board,
                            threadId = state.threadId,
                            message = load.message,
                            onRetry = onRefresh,
                            onBackToCatalog = onBackToCatalog,
                        )
                    }

                    is LoadState.Content -> {
                        val contentTree = load.data
                        PullToRefreshBox(
                            isRefreshing = isRefreshing,
                            onRefresh = onRefresh,
                            modifier = Modifier.fillMaxSize(),
                        ) {
                            LazyColumn(
                                state = listState,
                                modifier = Modifier.fillMaxSize(),
                                contentPadding = PaddingValues(
                                    start = 12.dp,
                                    end = 12.dp,
                                    top = 12.dp,
                                    bottom = 84.dp,
                                ),
                            ) {
                                item(key = "op-${contentTree.op.post.no}") {
                                    OpPostCard(
                                        board = state.board,
                                        tree = contentTree,
                                        sfwMode = sfwMode,
                                        activePosterId = filter.posterId,
                                        copiedNo = copiedNo,
                                        isHighlighted = highlightedNo == contentTree.op.post.no,
                                        onTogglePosterId = ::togglePosterId,
                                        onCopyQuote = ::copyQuote,
                                        onOpenMedia = { lightboxPostNo = it },
                                        onQuoteClick = ::openQuotePreview,
                                        onCrossBoardClick = onNavigateThread,
                                        onOpenExternal = { openExternal(contentTree.op.post.no) },
                                    )
                                    Spacer(modifier = Modifier.height(10.dp))
                                }

                                if (filtering) {
                                    item(key = "active-filter-bar") {
                                        ActiveFilterBanner(
                                            matchCount = visibleRows.size,
                                            filter = filter,
                                            posterCount = filter.posterId?.let { countPosterPosts(contentTree, it) } ?: 0,
                                            onClearPosterId = { filter = filter.copy(posterId = null) },
                                            onClearAll = { filter = ThreadFilterState() },
                                        )
                                        Spacer(modifier = Modifier.height(8.dp))
                                    }
                                }

                                if (visibleRows.isEmpty()) {
                                    item(key = "empty-replies") {
                                        Box(
                                            modifier = Modifier
                                                .fillMaxWidth()
                                                .padding(vertical = 36.dp),
                                            contentAlignment = Alignment.Center,
                                        ) {
                                            Text(
                                                text = if (filtering) "No replies match the current filter" else "No replies yet",
                                                fontSize = 14.sp,
                                                color = BetterBoardColors.TextMuted,
                                            )
                                        }
                                    }
                                } else {
                                    items(visibleRows, key = { it.node.post.no }) { row ->
                                        ThreadReplyRow(
                                            board = state.board,
                                            row = row,
                                            isFlat = effectiveFlat,
                                            isHidden = hiddenSet.contains(row.node.post.no),
                                            isUnread = state.unreadNos.contains(row.node.post.no) || row.node.isNew,
                                            isHighlighted = highlightedNo == row.node.post.no,
                                            activePosterId = filter.posterId,
                                            copiedNo = copiedNo,
                                            sfwMode = sfwMode,
                                            onToggleCollapse = ::toggleCollapse,
                                            onToggleHide = ::toggleHide,
                                            onTogglePosterId = ::togglePosterId,
                                            onCopyQuote = ::copyQuote,
                                            onOpenMedia = { lightboxPostNo = it },
                                            onQuoteClick = ::openQuotePreview,
                                            onCrossBoardClick = onNavigateThread,
                                            onOpenExternal = { openExternal(row.node.post.no) },
                                        )
                                        if (row.railAncestors.isEmpty()) {
                                            HorizontalDivider(
                                                thickness = 1.dp,
                                                color = BetterBoardColors.BorderSubtle,
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                if (state.unreadNos.isNotEmpty() && tree != null) {
                    UnreadPostsPill(
                        count = state.unreadNos.size,
                        onJumpToUnread = {
                            val oldest = state.unreadNos.minOrNull()
                            if (oldest != null) {
                                jumpToPost(oldest)
                            }
                            onMarkUnreadRead()
                        },
                        onDismiss = onMarkUnreadRead,
                        modifier = Modifier
                            .align(Alignment.BottomCenter)
                            .navigationBarsPadding()
                            .padding(bottom = 14.dp),
                    )
                }
            }
        }

        if (galleryOpen && tree != null && tree.mediaPosts.isNotEmpty()) {
            MediaGalleryOverlay(
                board = state.board,
                mediaPosts = tree.mediaPosts,
                sfwMode = sfwMode,
                onSelectMedia = { postNo -> lightboxPostNo = postNo },
                onJumpToPost = ::jumpToPost,
                onClose = { galleryOpen = false },
            )
        }

        val activeLightboxNo = lightboxPostNo
        if (activeLightboxNo != null && tree != null && tree.mediaPosts.isNotEmpty()) {
            MediaLightboxOverlay(
                board = state.board,
                mediaPosts = tree.mediaPosts,
                initialPostNo = activeLightboxNo,
                mediaOkHttpClient = mediaOkHttpClient,
                onJumpToPost = ::jumpToPost,
                onClose = { lightboxPostNo = null },
            )
        }
    }

    val previewPostNo = quotePreviewStack.lastOrNull()
    val previewNode = if (previewPostNo != null && tree != null) tree.byNo[previewPostNo] else null
    if (previewNode != null && tree != null) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { quotePreviewStack = emptyList() },
            sheetState = sheetState,
            containerColor = BetterBoardColors.BgSurface,
            contentColor = BetterBoardColors.TextPrimary,
            dragHandle = null,
        ) {
            QuotePreviewSheet(
                board = state.board,
                node = previewNode,
                isOp = previewNode.post.no == tree.op.post.no,
                canGoBack = quotePreviewStack.size > 1,
                sfwMode = sfwMode,
                copied = copiedNo == previewNode.post.no,
                onBackPreview = { quotePreviewStack = quotePreviewStack.dropLast(1) },
                onNestedQuoteClick = { nestedNo ->
                    if (tree.byNo.containsKey(nestedNo)) {
                        quotePreviewStack = quotePreviewStack + nestedNo
                    }
                },
                onCrossBoardClick = { crossBoard, crossThread ->
                    quotePreviewStack = emptyList()
                    onNavigateThread(crossBoard, crossThread)
                },
                onOpenMedia = { no ->
                    quotePreviewStack = emptyList()
                    lightboxPostNo = no
                },
                onCopyQuote = { copyQuote(previewNode.post.no) },
                onJumpToPost = { jumpToPost(previewNode.post.no) },
            )
        }
    }

    if (controlsSheetOpen) {
        val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
        ModalBottomSheet(
            onDismissRequest = { controlsSheetOpen = false },
            sheetState = sheetState,
            containerColor = BetterBoardColors.BgSurface,
            contentColor = BetterBoardColors.TextPrimary,
            dragHandle = null,
        ) {
            ThreadControlsSheet(
                layout = layout,
                sort = sort,
                filter = filter,
                autoRefresh = state.autoRefresh,
                secondsToRefresh = state.secondsToRefresh,
                sfwMode = sfwMode,
                hasCollapsed = collapsedSet.isNotEmpty(),
                canCollapseBranches = !effectiveFlat && tree != null,
                onChangeLayout = onChangeLayout,
                onChangeSort = { sort = it },
                onQueryChange = { filter = filter.copy(query = it) },
                onToggleMediaOnly = { filter = filter.copy(mediaOnly = !filter.mediaOnly) },
                onClearFilter = { filter = ThreadFilterState() },
                onToggleAutoRefresh = onToggleAutoRefresh,
                onToggleSfw = onToggleSfw,
                onToggleCollapseAll = {
                    val currentTree = tree ?: return@ThreadControlsSheet
                    collapsedSet = if (collapsedSet.isNotEmpty()) {
                        emptySet()
                    } else {
                        currentTree.topLevelReplies
                            .filter { it.children.isNotEmpty() }
                            .mapTo(HashSet()) { it.post.no }
                    }
                    controlsSheetOpen = false
                },
                onOpenOn4chan = {
                    controlsSheetOpen = false
                    openExternal(null)
                },
            )
        }
    }
}

@Composable
private fun ThreadTopBar(
    board: String,
    threadId: Long,
    subject: String,
    archivedOrMissing: Boolean,
    autoRefresh: Boolean,
    secondsToRefresh: Int,
    isSaved: Boolean,
    mediaCount: Int,
    hasActiveControls: Boolean,
    onBack: () -> Unit,
    onToggleSave: () -> Unit,
    onOpenGallery: () -> Unit,
    onOpenControls: () -> Unit,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(56.dp)
            .padding(horizontal = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        IconButton(
            onClick = onBack,
            modifier = Modifier.size(48.dp),
        ) {
            Icon(
                imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                contentDescription = "Back",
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
                    text = "/$board/ #$threadId",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 12.5.sp,
                        fontWeight = FontWeight.Medium,
                        color = BetterBoardColors.Accent,
                    ),
                    maxLines = 1,
                )
                if (archivedOrMissing) {
                    Text(
                        text = "404",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 10.5.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = BetterBoardColors.Danger,
                        ),
                        modifier = Modifier
                            .clip(RoundedCornerShape(4.dp))
                            .background(BetterBoardColors.DangerSurface)
                            .padding(horizontal = 5.dp, vertical = 1.dp),
                    )
                } else if (autoRefresh) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(3.dp),
                    ) {
                        Box(
                            modifier = Modifier
                                .size(5.dp)
                                .clip(CircleShape)
                                .background(BetterBoardColors.Greentext),
                        )
                        Text(
                            text = "${secondsToRefresh}s",
                            style = BetterBoardTypography.MonoTabular.copy(
                                fontSize = 11.sp,
                                color = BetterBoardColors.TextMuted,
                            ),
                        )
                    }
                }
            }
            if (subject.isNotEmpty()) {
                Text(
                    text = subject,
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                    maxLines = 1,
                    overflow = TextOverflow.Ellipsis,
                )
            }
        }

        IconButton(
            onClick = onToggleSave,
            modifier = Modifier.size(48.dp),
        ) {
            Icon(
                imageVector = if (isSaved) Icons.Rounded.Bookmark else Icons.Outlined.BookmarkBorder,
                contentDescription = if (isSaved) "Remove saved thread" else "Save thread",
                tint = if (isSaved) BetterBoardColors.Accent else BetterBoardColors.TextSecondary,
                modifier = Modifier.size(21.dp),
            )
        }

        if (mediaCount > 0) {
            IconButton(
                onClick = onOpenGallery,
                modifier = Modifier.size(48.dp),
            ) {
                Box(contentAlignment = Alignment.Center) {
                    Icon(
                        imageVector = Icons.Outlined.PhotoLibrary,
                        contentDescription = "Open media gallery ($mediaCount items)",
                        tint = BetterBoardColors.TextSecondary,
                        modifier = Modifier.size(21.dp),
                    )
                    Text(
                        text = if (mediaCount > 99) "99+" else mediaCount.toString(),
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 9.sp,
                            fontWeight = FontWeight.SemiBold,
                            color = BetterBoardColors.TextPrimary,
                        ),
                        modifier = Modifier
                            .align(Alignment.TopEnd)
                            .clip(RoundedCornerShape(4.dp))
                            .background(BetterBoardColors.SlateAnchor)
                            .padding(horizontal = 3.dp, vertical = 0.5.dp),
                    )
                }
            }
        }

        IconButton(
            onClick = onOpenControls,
            modifier = Modifier.size(48.dp),
        ) {
            Box {
                Icon(
                    imageVector = Icons.Outlined.Tune,
                    contentDescription = "Thread controls",
                    tint = if (hasActiveControls) BetterBoardColors.Accent else BetterBoardColors.TextSecondary,
                    modifier = Modifier.size(21.dp),
                )
                if (hasActiveControls) {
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

@Composable
private fun OpPostCard(
    board: String,
    tree: ThreadTree,
    sfwMode: Boolean,
    activePosterId: String?,
    copiedNo: Long?,
    isHighlighted: Boolean,
    onTogglePosterId: (String) -> Unit,
    onCopyQuote: (Long) -> Unit,
    onOpenMedia: (Long) -> Unit,
    onQuoteClick: (Long) -> Unit,
    onCrossBoardClick: (String, Long) -> Unit,
    onOpenExternal: () -> Unit,
) {
    val op = tree.op
    val post = op.post
    val subject = remember(post.sub) { post.sub?.let(::decodeHtmlEntities).orEmpty() }
    val bgColor by animateColorAsState(
        targetValue = if (isHighlighted) BetterBoardColors.PostFlash else BetterBoardColors.BgSurface,
        animationSpec = tween(durationMillis = 800),
        label = "opHighlight",
    )
    val shape = RoundedCornerShape(12.dp)

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(bgColor)
            .border(1.dp, BetterBoardColors.BorderStrong, shape)
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp),
    ) {
        PostMetaFlow(
            post = post,
            isOp = true,
            activePosterId = activePosterId,
            onTogglePosterId = onTogglePosterId,
            onCopyQuote = onCopyQuote,
        )

        if (subject.isNotEmpty()) {
            Text(
                text = subject,
                fontSize = 18.sp,
                lineHeight = 24.sp,
                fontWeight = FontWeight.SemiBold,
                color = BetterBoardColors.TextPrimary,
            )
        }

        if (post.hasMedia) {
            PostMediaAttachment(
                board = board,
                post = post,
                isOp = true,
                sfwMode = sfwMode,
                onOpenLightbox = { onOpenMedia(post.no) },
            )
        }

        CommentBody(
            postNo = post.no,
            tokens = op.tokens,
            onQuoteClick = onQuoteClick,
            onCrossBoardClick = onCrossBoardClick,
        )

        if (op.backlinkNos.isNotEmpty()) {
            HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)
            BacklinksFlow(
                nos = op.backlinkNos,
                limit = 14,
                label = "Quoted by",
                onQuoteClick = onQuoteClick,
            )
        }

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(12.dp),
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
                    text = "${tree.totalReplies}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 12.sp,
                        color = BetterBoardColors.TextSecondary,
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
                    text = "${tree.totalImages}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 12.sp,
                        color = BetterBoardColors.TextSecondary,
                    ),
                )
            }
            if (tree.uniquePosters > 0) {
                Row(
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Group,
                        contentDescription = null,
                        tint = BetterBoardColors.TextMuted,
                        modifier = Modifier.size(13.dp),
                    )
                    Text(
                        text = "${tree.uniquePosters}",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 12.sp,
                            color = BetterBoardColors.TextSecondary,
                        ),
                    )
                }
            }
            Spacer(modifier = Modifier.weight(1f))
            SmallActionPill(
                icon = if (copiedNo == post.no) Icons.Outlined.Check else Icons.Outlined.ContentCopy,
                label = if (copiedNo == post.no) "Copied" else "Quote",
                tint = if (copiedNo == post.no) BetterBoardColors.Greentext else BetterBoardColors.TextSecondary,
                onClick = { onCopyQuote(post.no) },
            )
            SmallActionPill(
                icon = Icons.Outlined.OpenInBrowser,
                label = "4chan",
                tint = BetterBoardColors.TextSecondary,
                onClick = onOpenExternal,
            )
        }
    }
}

@Composable
private fun ThreadReplyRow(
    board: String,
    row: VisibleThreadRow,
    isFlat: Boolean,
    isHidden: Boolean,
    isUnread: Boolean,
    isHighlighted: Boolean,
    activePosterId: String?,
    copiedNo: Long?,
    sfwMode: Boolean,
    onToggleCollapse: (Long) -> Unit,
    onToggleHide: (Long) -> Unit,
    onTogglePosterId: (String) -> Unit,
    onCopyQuote: (Long) -> Unit,
    onOpenMedia: (Long) -> Unit,
    onQuoteClick: (Long) -> Unit,
    onCrossBoardClick: (String, Long) -> Unit,
    onOpenExternal: () -> Unit,
) {
    val node = row.node
    val post = node.post
    val bgColor by animateColorAsState(
        targetValue = if (isHighlighted) BetterBoardColors.PostFlash else Color.Transparent,
        animationSpec = tween(durationMillis = 800),
        label = "postHighlight",
    )

    Row(
        modifier = Modifier
            .fillMaxWidth()
            .height(IntrinsicSize.Min)
            .clip(RoundedCornerShape(8.dp))
            .background(bgColor),
    ) {
        if (!isFlat && row.railAncestors.isNotEmpty()) {
            for (ancestorNo in row.railAncestors) {
                Box(
                    modifier = Modifier
                        .width(12.dp)
                        .fillMaxHeight()
                        .clickable { onToggleCollapse(ancestorNo) },
                    contentAlignment = Alignment.Center,
                ) {
                    Box(
                        modifier = Modifier
                            .width(2.dp)
                            .fillMaxHeight()
                            .background(BetterBoardColors.SlateRail),
                    )
                }
            }
        }

        if (isHidden) {
            Row(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 44.dp)
                    .padding(horizontal = 6.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(
                    text = "#${post.no}",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 12.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
                Text(
                    text = "Hidden",
                    fontSize = 12.sp,
                    color = BetterBoardColors.TextMuted,
                )
                Text(
                    text = "Show",
                    fontSize = 12.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.Accent,
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .clickable { onToggleHide(post.no) }
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                )
            }
        } else {
            Column(
                modifier = Modifier
                    .weight(1f)
                    .padding(start = if (row.railAncestors.isEmpty()) 2.dp else 6.dp, end = 2.dp, top = 10.dp, bottom = 8.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    val avatarBg = remember(post.id, post.trip, post.name, post.no) {
                        posterTint(post.id ?: post.trip ?: post.name ?: post.no.toString())
                    }
                    Box(
                        modifier = Modifier
                            .size(26.dp)
                            .clip(CircleShape)
                            .background(avatarBg)
                            .border(1.dp, BetterBoardColors.BorderStrong, CircleShape)
                            .then(
                                if (!isFlat) Modifier.clickable { onToggleCollapse(post.no) } else Modifier,
                            ),
                        contentAlignment = Alignment.Center,
                    ) {
                        Text(
                            text = avatarLabel(post),
                            style = BetterBoardTypography.MonoTabular.copy(
                                fontSize = 10.5.sp,
                                fontWeight = FontWeight.Medium,
                                color = BetterBoardColors.TextPrimary,
                            ),
                        )
                    }

                    Box(modifier = Modifier.weight(1f)) {
                        PostMetaFlow(
                            post = post,
                            isOp = false,
                            activePosterId = activePosterId,
                            isUnread = isUnread,
                            onTogglePosterId = onTogglePosterId,
                            onCopyQuote = onCopyQuote,
                        )
                    }
                }

                if (row.isCollapsed) {
                    Row(
                        modifier = Modifier
                            .heightIn(min = 36.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(BetterBoardColors.BgRaised)
                            .clickable { onToggleCollapse(post.no) }
                            .padding(horizontal = 10.dp, vertical = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(5.dp),
                    ) {
                        Icon(
                            imageVector = Icons.Outlined.AddCircleOutline,
                            contentDescription = null,
                            tint = BetterBoardColors.TextSecondary,
                            modifier = Modifier.size(14.dp),
                        )
                        Text(
                            text = if (node.descendantCount > 0) {
                                "Expand (${node.descendantCount + 1})"
                            } else {
                                "Expand"
                            },
                            style = BetterBoardTypography.MonoTabular.copy(
                                fontSize = 12.sp,
                                color = BetterBoardColors.TextSecondary,
                            ),
                        )
                    }
                } else {
                    if (post.hasMedia) {
                        PostMediaAttachment(
                            board = board,
                            post = post,
                            isOp = false,
                            sfwMode = sfwMode,
                            onOpenLightbox = { onOpenMedia(post.no) },
                        )
                    }

                    CommentBody(
                        postNo = post.no,
                        tokens = node.tokens,
                        onQuoteClick = onQuoteClick,
                        onCrossBoardClick = onCrossBoardClick,
                    )

                    if (node.backlinkNos.isNotEmpty()) {
                        BacklinksFlow(
                            nos = node.backlinkNos,
                            onQuoteClick = onQuoteClick,
                        )
                    }

                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp),
                    ) {
                        SmallActionPill(
                            icon = if (copiedNo == post.no) Icons.Outlined.Check else Icons.Outlined.ContentCopy,
                            label = if (copiedNo == post.no) "Copied" else "Quote",
                            tint = if (copiedNo == post.no) BetterBoardColors.Greentext else BetterBoardColors.TextMuted,
                            onClick = { onCopyQuote(post.no) },
                        )
                        SmallActionPill(
                            icon = Icons.Outlined.OpenInBrowser,
                            label = "4chan",
                            tint = BetterBoardColors.TextMuted,
                            onClick = onOpenExternal,
                        )
                        SmallActionPill(
                            icon = Icons.Outlined.VisibilityOff,
                            label = "Hide",
                            tint = BetterBoardColors.TextMuted,
                            onClick = { onToggleHide(post.no) },
                        )
                        if (!isFlat && row.hasChildren) {
                            SmallActionPill(
                                icon = Icons.Outlined.UnfoldLess,
                                label = "${node.descendantCount}",
                                tint = BetterBoardColors.TextMuted,
                                onClick = { onToggleCollapse(post.no) },
                            )
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun PostMetaFlow(
    post: RawPost,
    isOp: Boolean,
    activePosterId: String?,
    isUnread: Boolean = false,
    onTogglePosterId: (String) -> Unit,
    onCopyQuote: (Long) -> Unit,
) {
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        if (isOp) {
            Text(
                text = "OP",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 10.5.sp,
                    fontWeight = FontWeight.SemiBold,
                    color = BetterBoardColors.Accent,
                ),
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(BetterBoardColors.SlateAnchor)
                    .padding(horizontal = 5.dp, vertical = 1.dp),
            )
        }
        Text(
            text = post.name?.takeIf { it.isNotBlank() } ?: "Anonymous",
            fontSize = 13.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.TextPrimary,
        )
        if (!post.trip.isNullOrEmpty()) {
            Text(
                text = post.trip,
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 11.5.sp,
                    color = BetterBoardColors.TextSecondary,
                ),
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(BetterBoardColors.BgRaised)
                    .padding(horizontal = 5.dp, vertical = 1.dp),
            )
        }
        if (!post.id.isNullOrEmpty()) {
            val filtered = activePosterId == post.id
            Text(
                text = "ID ${post.id}",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 11.5.sp,
                    color = if (filtered) BetterBoardColors.Accent else BetterBoardColors.TextPrimary,
                ),
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(BetterBoardColors.SlateAnchor.copy(alpha = if (filtered) 1f else 0.75f))
                    .border(
                        width = 1.dp,
                        color = if (filtered) BetterBoardColors.Accent else Color.Transparent,
                        shape = RoundedCornerShape(4.dp),
                    )
                    .clickable { onTogglePosterId(post.id) }
                    .padding(horizontal = 5.dp, vertical = 1.dp),
            )
        }
        if (!post.capcode.isNullOrEmpty()) {
            Text(
                text = post.capcode,
                fontSize = 11.5.sp,
                fontWeight = FontWeight.Medium,
                color = BetterBoardColors.Danger,
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(BetterBoardColors.DangerSurface)
                    .padding(horizontal = 5.dp, vertical = 1.dp),
            )
        }
        if (!post.countryName.isNullOrEmpty()) {
            Text(
                text = post.countryName,
                fontSize = 11.5.sp,
                color = BetterBoardColors.TextSecondary,
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(BetterBoardColors.BgRaised)
                    .padding(horizontal = 5.dp, vertical = 1.dp),
            )
        }
        Text(
            text = "· ${formatRelativeTime(post.time)}",
            fontSize = 12.sp,
            color = BetterBoardColors.TextMuted,
        )
        Text(
            text = "#${post.no}",
            style = BetterBoardTypography.MonoTabular.copy(
                fontSize = 12.sp,
                color = BetterBoardColors.TextMuted,
            ),
            modifier = Modifier
                .clip(RoundedCornerShape(4.dp))
                .clickable { onCopyQuote(post.no) }
                .padding(horizontal = 2.dp),
        )
        if (isUnread) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(4.dp),
            ) {
                Box(
                    modifier = Modifier
                        .size(6.dp)
                        .clip(CircleShape)
                        .background(BetterBoardColors.Accent),
                )
                Text(
                    text = "New",
                    fontSize = 11.5.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.Accent,
                )
            }
        }
    }
}

@Composable
private fun PostMediaAttachment(
    board: String,
    post: RawPost,
    isOp: Boolean,
    sfwMode: Boolean,
    onOpenLightbox: () -> Unit,
) {
    val tim = post.tim ?: return
    val ext = post.ext ?: return
    val thumbUrl = remember(board, tim) { getThumbnailUrl(board, tim) }
    val meta = remember(post.w, post.h, post.fsize) {
        buildList {
            if (post.w != null && post.h != null) add("${post.w}×${post.h}")
            val size = formatFileSize(post.fsize)
            if (size.isNotEmpty()) add(size)
        }.joinToString(" · ")
    }

    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.spacedBy(10.dp),
        verticalAlignment = Alignment.Top,
    ) {
        SfwThumbnail(
            imageUrl = thumbUrl,
            contentDescription = "${post.filename.orEmpty()}$ext",
            sfwMode = sfwMode,
            cornerRadius = if (isOp) 10.dp else 8.dp,
            onRevealedClick = onOpenLightbox,
            modifier = if (isOp) Modifier.size(120.dp) else Modifier.size(92.dp),
            overlayContent = if (post.isVideo) {
                {
                    Box(
                        modifier = Modifier
                            .fillMaxSize()
                            .padding(5.dp),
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
                                    fontSize = 10.sp,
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
                .weight(1f)
                .padding(top = 2.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = "${post.filename.orEmpty()}$ext",
                fontSize = 12.5.sp,
                color = BetterBoardColors.TextSecondary,
                maxLines = 2,
                overflow = TextOverflow.Ellipsis,
            )
            if (meta.isNotEmpty()) {
                Text(
                    text = meta,
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.5.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
            }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun BacklinksFlow(
    nos: List<Long>,
    onQuoteClick: (Long) -> Unit,
    limit: Int? = null,
    label: String? = null,
) {
    val shown = if (limit != null && nos.size > limit) nos.take(limit) else nos
    FlowRow(
        horizontalArrangement = Arrangement.spacedBy(6.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (label != null) {
            Text(
                text = label,
                fontSize = 11.5.sp,
                color = BetterBoardColors.TextMuted,
                modifier = Modifier.align(Alignment.CenterVertically),
            )
        }
        for (no in shown) {
            Text(
                text = ">>$no",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 11.5.sp,
                    color = BetterBoardColors.TextSecondary,
                ),
                modifier = Modifier
                    .clip(RoundedCornerShape(4.dp))
                    .background(BetterBoardColors.BgRaised)
                    .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(4.dp))
                    .clickable { onQuoteClick(no) }
                    .padding(horizontal = 6.dp, vertical = 3.dp),
            )
        }
        if (limit != null && nos.size > limit) {
            Text(
                text = "+${nos.size - limit} more",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 11.5.sp,
                    color = BetterBoardColors.TextMuted,
                ),
                modifier = Modifier.align(Alignment.CenterVertically),
            )
        }
    }
}

@Composable
private fun SmallActionPill(
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    tint: Color,
    onClick: () -> Unit,
) {
    Row(
        modifier = Modifier
            .heightIn(min = 32.dp)
            .clip(RoundedCornerShape(6.dp))
            .clickable(onClick = onClick)
            .padding(horizontal = 6.dp, vertical = 4.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(4.dp),
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = tint,
            modifier = Modifier.size(13.5.dp),
        )
        Text(
            text = label,
            fontSize = 11.5.sp,
            color = tint,
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ActiveFilterBanner(
    matchCount: Int,
    filter: ThreadFilterState,
    posterCount: Int,
    onClearPosterId: () -> Unit,
    onClearAll: () -> Unit,
) {
    val shape = RoundedCornerShape(8.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .clip(shape)
            .background(BetterBoardColors.BgSurface)
            .border(1.dp, BetterBoardColors.BorderSubtle, shape)
            .padding(horizontal = 12.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        FlowRow(
            modifier = Modifier.weight(1f),
            horizontalArrangement = Arrangement.spacedBy(6.dp),
            verticalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            Text(
                text = "$matchCount matching ${if (matchCount == 1) "reply" else "replies"}",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 12.sp,
                    color = BetterBoardColors.TextPrimary,
                ),
            )
            if (!filter.posterId.isNullOrEmpty()) {
                Row(
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(BetterBoardColors.SlateAnchor)
                        .border(1.dp, BetterBoardColors.Accent.copy(alpha = 0.5f), RoundedCornerShape(4.dp))
                        .clickable(onClick = onClearPosterId)
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(4.dp),
                ) {
                    Text(
                        text = "ID ${filter.posterId} ($posterCount)",
                        style = BetterBoardTypography.MonoTabular.copy(
                            fontSize = 11.5.sp,
                            color = BetterBoardColors.Accent,
                        ),
                    )
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = "Clear poster filter",
                        tint = BetterBoardColors.Accent,
                        modifier = Modifier.size(12.dp),
                    )
                }
            }
            if (filter.mediaOnly) {
                Text(
                    text = "Media only",
                    fontSize = 11.5.sp,
                    color = BetterBoardColors.TextPrimary,
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(BetterBoardColors.BgRaised)
                        .padding(horizontal = 6.dp, vertical = 2.dp),
                )
            }
        }
        Text(
            text = "Clear",
            fontSize = 12.5.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.Accent,
            modifier = Modifier
                .clip(RoundedCornerShape(6.dp))
                .clickable(onClick = onClearAll)
                .padding(horizontal = 8.dp, vertical = 4.dp),
        )
    }
}

@Composable
private fun UnreadPostsPill(
    count: Int,
    onJumpToUnread: () -> Unit,
    onDismiss: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier,
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        Row(
            modifier = Modifier
                .heightIn(min = 44.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(BetterBoardColors.SlateAnchor)
                .border(1.dp, BetterBoardColors.BorderStrong, RoundedCornerShape(10.dp))
                .clickable(onClick = onJumpToUnread)
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Box(
                modifier = Modifier
                    .size(7.dp)
                    .clip(CircleShape)
                    .background(BetterBoardColors.Accent),
            )
            Text(
                text = "$count new ${if (count == 1) "reply" else "replies"}",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 13.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                ),
            )
            Icon(
                imageVector = Icons.Outlined.ArrowDownward,
                contentDescription = null,
                tint = BetterBoardColors.Accent,
                modifier = Modifier.size(16.dp),
            )
        }

        Box(
            modifier = Modifier
                .size(44.dp)
                .clip(RoundedCornerShape(10.dp))
                .background(BetterBoardColors.BgSurface)
                .border(1.dp, BetterBoardColors.BorderStrong, RoundedCornerShape(10.dp))
                .clickable(onClick = onDismiss),
            contentAlignment = Alignment.Center,
        ) {
            Icon(
                imageVector = Icons.Outlined.Close,
                contentDescription = "Dismiss unread indicator",
                tint = BetterBoardColors.TextMuted,
                modifier = Modifier.size(18.dp),
            )
        }
    }
}

@Composable
private fun QuotePreviewSheet(
    board: String,
    node: ThreadNode,
    isOp: Boolean,
    canGoBack: Boolean,
    sfwMode: Boolean,
    copied: Boolean,
    onBackPreview: () -> Unit,
    onNestedQuoteClick: (Long) -> Unit,
    onCrossBoardClick: (String, Long) -> Unit,
    onOpenMedia: (Long) -> Unit,
    onCopyQuote: () -> Unit,
    onJumpToPost: () -> Unit,
) {
    val post = node.post
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            if (canGoBack) {
                IconButton(
                    onClick = onBackPreview,
                    modifier = Modifier.size(36.dp),
                ) {
                    Icon(
                        imageVector = Icons.AutoMirrored.Outlined.ArrowBack,
                        contentDescription = "Previous preview",
                        tint = BetterBoardColors.TextSecondary,
                        modifier = Modifier.size(18.dp),
                    )
                }
            }
            Text(
                text = post.name?.takeIf { it.isNotBlank() } ?: "Anonymous",
                fontSize = 13.5.sp,
                fontWeight = FontWeight.Medium,
                color = BetterBoardColors.TextPrimary,
            )
            if (isOp) {
                Text(
                    text = "OP",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 10.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = BetterBoardColors.Accent,
                    ),
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(BetterBoardColors.SlateAnchor)
                        .padding(horizontal = 5.dp, vertical = 1.dp),
                )
            }
            if (!post.id.isNullOrEmpty()) {
                Text(
                    text = post.id,
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 11.sp,
                        color = BetterBoardColors.TextSecondary,
                    ),
                    modifier = Modifier
                        .clip(RoundedCornerShape(4.dp))
                        .background(BetterBoardColors.BgRaised)
                        .padding(horizontal = 5.dp, vertical = 1.dp),
                )
            }
            Text(
                text = "· ${formatRelativeTime(post.time)}",
                fontSize = 12.sp,
                color = BetterBoardColors.TextMuted,
            )
            Spacer(modifier = Modifier.weight(1f))
            Text(
                text = "#${post.no}",
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 12.sp,
                    color = BetterBoardColors.TextMuted,
                ),
            )
        }

        Column(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(max = 320.dp)
                .verticalScroll(rememberScrollState()),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            if (post.hasMedia) {
                PostMediaAttachment(
                    board = board,
                    post = post,
                    isOp = false,
                    sfwMode = sfwMode,
                    onOpenLightbox = { onOpenMedia(post.no) },
                )
            }
            CommentBody(
                postNo = post.no,
                tokens = node.tokens,
                onQuoteClick = onNestedQuoteClick,
                onCrossBoardClick = onCrossBoardClick,
            )
        }

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier
                    .weight(1f)
                    .heightIn(min = 48.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BetterBoardColors.SlateAnchor)
                    .clickable(onClick = onJumpToPost)
                    .padding(horizontal = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.Center,
            ) {
                Icon(
                    imageVector = Icons.Outlined.SubdirectoryArrowRight,
                    contentDescription = null,
                    tint = BetterBoardColors.Accent,
                    modifier = Modifier.size(16.dp),
                )
                Spacer(modifier = Modifier.width(6.dp))
                Text(
                    text = "Jump to post",
                    fontSize = 14.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                )
            }

            Row(
                modifier = Modifier
                    .heightIn(min = 48.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BetterBoardColors.BgRaised)
                    .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(8.dp))
                    .clickable(onClick = onCopyQuote)
                    .padding(horizontal = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                Icon(
                    imageVector = if (copied) Icons.Outlined.Check else Icons.Outlined.ContentCopy,
                    contentDescription = null,
                    tint = if (copied) BetterBoardColors.Greentext else BetterBoardColors.TextSecondary,
                    modifier = Modifier.size(16.dp),
                )
                Text(
                    text = if (copied) "Copied" else "Copy",
                    fontSize = 13.5.sp,
                    color = if (copied) BetterBoardColors.Greentext else BetterBoardColors.TextSecondary,
                )
            }
        }
    }
}

@Composable
private fun ThreadControlsSheet(
    layout: ThreadLayout,
    sort: ThreadSort,
    filter: ThreadFilterState,
    autoRefresh: Boolean,
    secondsToRefresh: Int,
    sfwMode: Boolean,
    hasCollapsed: Boolean,
    canCollapseBranches: Boolean,
    onChangeLayout: (ThreadLayout) -> Unit,
    onChangeSort: (ThreadSort) -> Unit,
    onQueryChange: (String) -> Unit,
    onToggleMediaOnly: () -> Unit,
    onClearFilter: () -> Unit,
    onToggleAutoRefresh: () -> Unit,
    onToggleSfw: () -> Unit,
    onToggleCollapseAll: () -> Unit,
    onOpenOn4chan: () -> Unit,
) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .navigationBarsPadding()
            .verticalScroll(rememberScrollState())
            .padding(horizontal = 16.dp, vertical = 14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Text(
            text = "Filter replies",
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.TextMuted,
        )

        val fieldShape = RoundedCornerShape(8.dp)
        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 46.dp)
                .clip(fieldShape)
                .background(BetterBoardColors.BgCanvas)
                .border(1.dp, BetterBoardColors.BorderSubtle, fieldShape)
                .padding(horizontal = 12.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(
                imageVector = Icons.Outlined.Search,
                contentDescription = null,
                tint = BetterBoardColors.TextMuted,
                modifier = Modifier.size(18.dp),
            )
            Spacer(modifier = Modifier.width(8.dp))
            Box(modifier = Modifier.weight(1f), contentAlignment = Alignment.CenterStart) {
                if (filter.query.isEmpty()) {
                    Text(
                        text = "Search post text, ID, filename...",
                        fontSize = 14.sp,
                        color = BetterBoardColors.TextMuted,
                    )
                }
                BasicTextField(
                    value = filter.query,
                    onValueChange = onQueryChange,
                    singleLine = true,
                    textStyle = TextStyle(
                        fontSize = 14.sp,
                        color = BetterBoardColors.TextPrimary,
                    ),
                    cursorBrush = SolidColor(BetterBoardColors.Accent),
                    modifier = Modifier.fillMaxWidth(),
                )
            }
            if (isFilterActive(filter)) {
                IconButton(
                    onClick = onClearFilter,
                    modifier = Modifier.size(36.dp),
                ) {
                    Icon(
                        imageVector = Icons.Outlined.Close,
                        contentDescription = "Clear filters",
                        tint = BetterBoardColors.TextMuted,
                        modifier = Modifier.size(16.dp),
                    )
                }
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clickable(onClick = onToggleMediaOnly),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Text(
                text = "Media posts only",
                fontSize = 14.sp,
                color = BetterBoardColors.TextPrimary,
            )
            Switch(
                checked = filter.mediaOnly,
                onCheckedChange = { onToggleMediaOnly() },
                colors = switchColors(),
            )
        }

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        Text(
            text = "Layout",
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.TextMuted,
        )

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(8.dp))
                .background(BetterBoardColors.BgCanvas)
                .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(8.dp))
                .padding(3.dp),
            horizontalArrangement = Arrangement.spacedBy(4.dp),
        ) {
            LayoutSegmentButton(
                label = "Threaded",
                icon = Icons.Outlined.AccountTree,
                selected = layout == ThreadLayout.THREADED,
                onClick = { onChangeLayout(ThreadLayout.THREADED) },
                modifier = Modifier.weight(1f),
            )
            LayoutSegmentButton(
                label = "Flat",
                icon = Icons.AutoMirrored.Outlined.FormatListBulleted,
                selected = layout == ThreadLayout.FLAT,
                onClick = { onChangeLayout(ThreadLayout.FLAT) },
                modifier = Modifier.weight(1f),
            )
        }

        Text(
            text = "Sort replies",
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.TextMuted,
        )

        val sortOptions = listOf(
            ThreadSort.NEWEST to "Newest",
            ThreadSort.CHRONOLOGICAL to "Oldest",
            ThreadSort.MOST_REPLIED to "Most replied",
        )
        Column {
            for ((option, label) in sortOptions) {
                val selected = sort == option
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .heightIn(min = 46.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .clickable { onChangeSort(option) }
                        .padding(horizontal = 6.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween,
                ) {
                    Text(
                        text = label,
                        fontSize = 14.sp,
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
        }

        HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clickable(onClick = onToggleAutoRefresh),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "Auto-refresh (30s)",
                    fontSize = 14.sp,
                    color = BetterBoardColors.TextPrimary,
                )
                Text(
                    text = if (autoRefresh) "Next check in ${secondsToRefresh}s" else "Paused",
                    style = BetterBoardTypography.MonoTabular.copy(
                        fontSize = 12.sp,
                        color = BetterBoardColors.TextMuted,
                    ),
                )
            }
            Switch(
                checked = autoRefresh,
                onCheckedChange = { onToggleAutoRefresh() },
                colors = switchColors(),
            )
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clickable(onClick = onToggleSfw),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.SpaceBetween,
        ) {
            Column(modifier = Modifier.weight(1f)) {
                Text(
                    text = "SFW blur mode",
                    fontSize = 14.sp,
                    color = BetterBoardColors.TextPrimary,
                )
                Text(
                    text = "Blur thumbnails until tapped",
                    fontSize = 12.sp,
                    color = BetterBoardColors.TextMuted,
                )
            }
            Switch(
                checked = sfwMode,
                onCheckedChange = { onToggleSfw() },
                colors = switchColors(),
            )
        }

        if (canCollapseBranches) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .heightIn(min = 48.dp)
                    .clip(RoundedCornerShape(8.dp))
                    .background(BetterBoardColors.BgRaised)
                    .clickable(onClick = onToggleCollapseAll)
                    .padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Icon(
                    imageVector = if (hasCollapsed) Icons.Outlined.UnfoldMore else Icons.Outlined.UnfoldLess,
                    contentDescription = null,
                    tint = BetterBoardColors.TextSecondary,
                    modifier = Modifier.size(18.dp),
                )
                Text(
                    text = if (hasCollapsed) "Expand all branches" else "Collapse all branches",
                    fontSize = 14.sp,
                    color = BetterBoardColors.TextPrimary,
                )
            }
        }

        Row(
            modifier = Modifier
                .fillMaxWidth()
                .heightIn(min = 48.dp)
                .clip(RoundedCornerShape(8.dp))
                .background(BetterBoardColors.Accent)
                .clickable(onClick = onOpenOn4chan)
                .padding(horizontal = 14.dp),
            verticalAlignment = Alignment.CenterVertically,
            horizontalArrangement = Arrangement.Center,
        ) {
            Icon(
                imageVector = Icons.Outlined.OpenInBrowser,
                contentDescription = null,
                tint = BetterBoardColors.AccentInk,
                modifier = Modifier.size(18.dp),
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = "Open on 4chan",
                fontSize = 14.sp,
                fontWeight = FontWeight.Medium,
                color = BetterBoardColors.AccentInk,
            )
        }
    }
}

@Composable
private fun LayoutSegmentButton(
    label: String,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    selected: Boolean,
    onClick: () -> Unit,
    modifier: Modifier = Modifier,
) {
    Row(
        modifier = modifier
            .heightIn(min = 42.dp)
            .clip(RoundedCornerShape(6.dp))
            .background(if (selected) BetterBoardColors.SlateAnchor else Color.Transparent)
            .clickable(onClick = onClick)
            .padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.Center,
    ) {
        Icon(
            imageVector = icon,
            contentDescription = null,
            tint = if (selected) BetterBoardColors.Accent else BetterBoardColors.TextMuted,
            modifier = Modifier.size(16.dp),
        )
        Spacer(modifier = Modifier.width(6.dp))
        Text(
            text = label,
            fontSize = 13.5.sp,
            fontWeight = if (selected) FontWeight.Medium else FontWeight.Normal,
            color = if (selected) BetterBoardColors.TextPrimary else BetterBoardColors.TextSecondary,
        )
    }
}

@Composable
private fun switchColors() = SwitchDefaults.colors(
    checkedThumbColor = BetterBoardColors.AccentInk,
    checkedTrackColor = BetterBoardColors.Accent,
    uncheckedThumbColor = BetterBoardColors.TextSecondary,
    uncheckedTrackColor = BetterBoardColors.BgRaised,
    uncheckedBorderColor = BetterBoardColors.BorderStrong,
)

@Composable
private fun ThreadSkeleton() {
    Column(
        modifier = Modifier
            .fillMaxSize()
            .padding(14.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(160.dp)
                .clip(RoundedCornerShape(12.dp))
                .background(BetterBoardColors.BgSurface)
                .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(12.dp)),
        )
        repeat(4) {
            Box(
                modifier = Modifier
                    .fillMaxWidth()
                    .height(84.dp)
                    .clip(RoundedCornerShape(10.dp))
                    .background(BetterBoardColors.BgSurface.copy(alpha = 0.65f)),
            )
        }
    }
}

@Composable
private fun ThreadErrorCard(
    board: String,
    threadId: Long,
    message: String,
    onRetry: () -> Unit,
    onBackToCatalog: () -> Unit,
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
                text = "Could not load thread /$board/$threadId",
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
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                Row(
                    modifier = Modifier
                        .heightIn(min = 44.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(BetterBoardColors.SlateAnchor)
                        .clickable(onClick = onRetry)
                        .padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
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
                Row(
                    modifier = Modifier
                        .heightIn(min = 44.dp)
                        .clip(RoundedCornerShape(8.dp))
                        .background(BetterBoardColors.BgRaised)
                        .border(1.dp, BetterBoardColors.BorderSubtle, RoundedCornerShape(8.dp))
                        .clickable(onClick = onBackToCatalog)
                        .padding(horizontal = 14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text(
                        text = "Back to /$board/",
                        fontSize = 13.5.sp,
                        color = BetterBoardColors.TextSecondary,
                    )
                }
            }
        }
    }
}
