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
import androidx.compose.foundation.layout.fillMaxHeight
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
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Bookmark
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.DeleteOutline
import androidx.compose.material.icons.outlined.PushPin
import androidx.compose.material.icons.outlined.Refresh
import androidx.compose.material.icons.outlined.Search
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalDrawerSheet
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
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import org.betterboard.app.data.model.AppDestination
import org.betterboard.app.data.model.BoardSummary
import org.betterboard.app.data.model.SavedThread
import org.betterboard.app.ui.components.BetterBoardLogo
import org.betterboard.app.ui.theme.BetterBoardColors
import org.betterboard.app.ui.theme.BetterBoardTypography
import java.util.Locale

@Composable
fun BoardsDrawerContent(
    boards: List<BoardSummary>,
    boardsLoading: Boolean,
    boardsError: String?,
    pinnedBoards: List<String>,
    savedThreads: List<SavedThread>,
    activeDestination: AppDestination,
    onSelectBoard: (String) -> Unit,
    onSelectThread: (String, Long) -> Unit,
    onTogglePinBoard: (String) -> Unit,
    onRemoveSavedThread: (String, Long) -> Unit,
    onRetryBoards: () -> Unit,
) {
    var searchQuery by rememberSaveable { mutableStateOf("") }

    val boardByCode = remember(boards) { boards.associateBy { it.board } }
    val pinnedSet = remember(pinnedBoards) { pinnedBoards.toSet() }
    val normalizedQuery = remember(searchQuery) {
        searchQuery.trim().lowercase(Locale.US).trim('/')
    }

    val filteredPinned = remember(pinnedBoards, boardByCode, normalizedQuery) {
        if (normalizedQuery.isEmpty()) {
            pinnedBoards
        } else {
            pinnedBoards.filter { code ->
                code.lowercase(Locale.US).contains(normalizedQuery) ||
                    (boardByCode[code]?.title?.lowercase(Locale.US)?.contains(normalizedQuery) == true)
            }
        }
    }

    val filteredDirectory = remember(boards, normalizedQuery) {
        if (normalizedQuery.isEmpty()) {
            boards
        } else {
            boards.filter { b ->
                b.board.lowercase(Locale.US).contains(normalizedQuery) ||
                    b.title.lowercase(Locale.US).contains(normalizedQuery)
            }
        }
    }

    ModalDrawerSheet(
        modifier = Modifier
            .width(312.dp)
            .fillMaxHeight(),
        drawerContainerColor = BetterBoardColors.BgSidebar,
        drawerContentColor = BetterBoardColors.TextPrimary,
        drawerTonalElevation = 0.dp,
    ) {
        Column(
            modifier = Modifier
                .fillMaxHeight()
                .statusBarsPadding()
                .navigationBarsPadding(),
        ) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 16.dp, vertical = 14.dp),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                BetterBoardLogo(size = 28.dp)
                Text(
                    text = "BetterBoard",
                    fontSize = 16.sp,
                    fontWeight = FontWeight.Medium,
                    color = BetterBoardColors.TextPrimary,
                )
            }

            DrawerSearchField(
                query = searchQuery,
                onQueryChange = { searchQuery = it },
                modifier = Modifier
                    .fillMaxWidth()
                    .padding(horizontal = 14.dp)
                    .padding(bottom = 10.dp),
            )

            HorizontalDivider(thickness = 1.dp, color = BetterBoardColors.BorderSubtle)

            LazyColumn(
                modifier = Modifier.weight(1f),
                contentPadding = PaddingValues(horizontal = 10.dp, vertical = 10.dp),
                verticalArrangement = Arrangement.spacedBy(2.dp),
            ) {
                item(key = "hdr-pinned") {
                    DrawerSectionHeader(
                        title = "Pinned boards",
                        count = filteredPinned.size.takeIf { it > 0 },
                    )
                }

                if (filteredPinned.isEmpty()) {
                    item(key = "empty-pinned") {
                        Text(
                            text = if (normalizedQuery.isEmpty()) "No pinned boards" else "No matching pinned boards",
                            fontSize = 13.sp,
                            color = BetterBoardColors.TextMuted,
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                        )
                    }
                } else {
                    items(filteredPinned, key = { "pin-$it" }) { code ->
                        val isActive = activeDestination.board == code && activeDestination is AppDestination.Catalog
                        val title = boardByCode[code]?.title ?: code
                        DrawerBoardRow(
                            code = code,
                            title = title,
                            isActive = isActive,
                            isPinned = true,
                            onSelect = { onSelectBoard(code) },
                            onTogglePin = { onTogglePinBoard(code) },
                        )
                    }
                }

                if (normalizedQuery.isEmpty()) {
                    item(key = "hdr-saved") {
                        Spacer(modifier = Modifier.height(14.dp))
                        DrawerSectionHeader(
                            title = "Saved threads",
                            count = savedThreads.size.takeIf { it > 0 },
                        )
                    }

                    if (savedThreads.isEmpty()) {
                        item(key = "empty-saved") {
                            Text(
                                text = "No saved threads",
                                fontSize = 13.sp,
                                color = BetterBoardColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                            )
                        }
                    } else {
                        items(savedThreads, key = { "saved-${it.board}-${it.threadId}" }) { item ->
                            val isActive = activeDestination is AppDestination.Thread &&
                                activeDestination.board == item.board &&
                                activeDestination.threadId == item.threadId
                            DrawerSavedThreadRow(
                                item = item,
                                isActive = isActive,
                                onOpen = { onSelectThread(item.board, item.threadId) },
                                onRemove = { onRemoveSavedThread(item.board, item.threadId) },
                            )
                        }
                    }
                }

                item(key = "hdr-directory") {
                    Spacer(modifier = Modifier.height(14.dp))
                    DrawerSectionHeader(
                        title = "All boards",
                        count = filteredDirectory.size.takeIf { it > 0 },
                    )
                }

                when {
                    boardsLoading && boards.isEmpty() -> {
                        item(key = "dir-loading") {
                            Text(
                                text = "Loading directory...",
                                fontSize = 13.sp,
                                color = BetterBoardColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                            )
                        }
                    }

                    boardsError != null && boards.isEmpty() -> {
                        item(key = "dir-error") {
                            Row(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .padding(horizontal = 10.dp, vertical = 6.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.SpaceBetween,
                            ) {
                                Text(
                                    text = "Directory unavailable",
                                    fontSize = 13.sp,
                                    color = BetterBoardColors.TextMuted,
                                )
                                IconButton(onClick = onRetryBoards) {
                                    Icon(
                                        imageVector = Icons.Outlined.Refresh,
                                        contentDescription = "Retry boards directory",
                                        tint = BetterBoardColors.TextSecondary,
                                        modifier = Modifier.size(18.dp),
                                    )
                                }
                            }
                        }
                    }

                    filteredDirectory.isEmpty() -> {
                        item(key = "dir-empty") {
                            Text(
                                text = "No matching boards",
                                fontSize = 13.sp,
                                color = BetterBoardColors.TextMuted,
                                modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                            )
                        }
                    }

                    else -> {
                        items(filteredDirectory, key = { "all-${it.board}" }) { board ->
                            val isActive = activeDestination.board == board.board &&
                                activeDestination is AppDestination.Catalog
                            DrawerBoardRow(
                                code = board.board,
                                title = board.title,
                                isActive = isActive,
                                isPinned = pinnedSet.contains(board.board),
                                onSelect = { onSelectBoard(board.board) },
                                onTogglePin = { onTogglePinBoard(board.board) },
                            )
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun DrawerSearchField(
    query: String,
    onQueryChange: (String) -> Unit,
    modifier: Modifier = Modifier,
) {
    val shape = RoundedCornerShape(8.dp)
    Row(
        modifier = modifier
            .heightIn(min = 44.dp)
            .clip(shape)
            .background(BetterBoardColors.BgSurface)
            .border(1.dp, BetterBoardColors.BorderSubtle, shape)
            .padding(horizontal = 10.dp),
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
            if (query.isEmpty()) {
                Text(
                    text = "Search boards",
                    fontSize = 14.sp,
                    color = BetterBoardColors.TextMuted,
                )
            }
            BasicTextField(
                value = query,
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
        if (query.isNotEmpty()) {
            IconButton(
                onClick = { onQueryChange("") },
                modifier = Modifier.size(36.dp),
            ) {
                Icon(
                    imageVector = Icons.Outlined.Close,
                    contentDescription = "Clear board search",
                    tint = BetterBoardColors.TextMuted,
                    modifier = Modifier.size(16.dp),
                )
            }
        }
    }
}

@Composable
private fun DrawerSectionHeader(
    title: String,
    count: Int?,
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 10.dp, vertical = 6.dp),
        verticalAlignment = Alignment.CenterVertically,
        horizontalArrangement = Arrangement.SpaceBetween,
    ) {
        Text(
            text = title,
            fontSize = 12.sp,
            fontWeight = FontWeight.Medium,
            color = BetterBoardColors.TextMuted,
        )
        if (count != null) {
            Text(
                text = count.toString(),
                style = BetterBoardTypography.MonoTabular.copy(
                    fontSize = 12.sp,
                    color = BetterBoardColors.TextMuted,
                ),
            )
        }
    }
}

@Composable
private fun DrawerBoardRow(
    code: String,
    title: String,
    isActive: Boolean,
    isPinned: Boolean,
    onSelect: () -> Unit,
    onTogglePin: () -> Unit,
) {
    val shape = RoundedCornerShape(8.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(shape)
            .background(if (isActive) BetterBoardColors.SlateAnchor else BetterBoardColors.BgSidebar)
            .clickable(onClick = onSelect)
            .padding(start = 10.dp, end = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(
            text = "/$code/",
            style = BetterBoardTypography.MonoTabular.copy(
                fontSize = 12.5.sp,
                fontWeight = if (isActive) FontWeight.SemiBold else FontWeight.Normal,
                color = if (isActive) BetterBoardColors.Accent else BetterBoardColors.TextMuted,
            ),
            modifier = Modifier.width(52.dp),
            maxLines = 1,
        )
        Text(
            text = title,
            fontSize = 14.sp,
            fontWeight = if (isActive) FontWeight.Medium else FontWeight.Normal,
            color = if (isActive) BetterBoardColors.TextPrimary else BetterBoardColors.TextSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        IconButton(
            onClick = onTogglePin,
            modifier = Modifier.size(44.dp),
        ) {
            Icon(
                imageVector = if (isPinned) Icons.Rounded.PushPin else Icons.Outlined.PushPin,
                contentDescription = if (isPinned) "Unpin /$code/" else "Pin /$code/",
                tint = if (isPinned) BetterBoardColors.Accent else BetterBoardColors.TextMuted,
                modifier = Modifier.size(17.dp),
            )
        }
    }
}

@Composable
private fun DrawerSavedThreadRow(
    item: SavedThread,
    isActive: Boolean,
    onOpen: () -> Unit,
    onRemove: () -> Unit,
) {
    val shape = RoundedCornerShape(8.dp)
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .heightIn(min = 48.dp)
            .clip(shape)
            .background(if (isActive) BetterBoardColors.SlateAnchor else BetterBoardColors.BgSidebar)
            .clickable(onClick = onOpen)
            .padding(start = 10.dp, end = 2.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(
            imageVector = Icons.Outlined.Bookmark,
            contentDescription = null,
            tint = if (isActive) BetterBoardColors.Accent else BetterBoardColors.TextMuted,
            modifier = Modifier.size(16.dp),
        )
        Spacer(modifier = Modifier.width(8.dp))
        Text(
            text = "/${item.board}/ ${item.subject}",
            fontSize = 13.5.sp,
            color = if (isActive) BetterBoardColors.TextPrimary else BetterBoardColors.TextSecondary,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis,
            modifier = Modifier.weight(1f),
        )
        IconButton(
            onClick = onRemove,
            modifier = Modifier.size(44.dp),
        ) {
            Icon(
                imageVector = Icons.Outlined.DeleteOutline,
                contentDescription = "Remove saved thread",
                tint = BetterBoardColors.TextMuted,
                modifier = Modifier.size(17.dp),
            )
        }
    }
}
